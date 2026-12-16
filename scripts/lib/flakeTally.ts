// Playwright's JSON report, as far as the nightly flake hunt reads it.
interface ReportResult {
  readonly status?: string
}
interface ReportTest {
  readonly results?: readonly ReportResult[]
}
interface ReportSpec {
  readonly title?: string
  readonly file?: string
  readonly line?: number
  readonly tests?: readonly ReportTest[]
}
interface ReportSuite {
  readonly specs?: readonly ReportSpec[]
  readonly suites?: readonly ReportSuite[]
}
export interface Report {
  readonly suites?: readonly ReportSuite[]
}

export interface Tally {
  readonly name: string
  readonly runs: number
  readonly failures: number
}

const COUNTED = new Set(['passed', 'failed', 'timedOut', 'interrupted'])

const specsIn = (suites: readonly ReportSuite[]): ReportSpec[] =>
  suites.flatMap((suite) => [...(suite.specs ?? []), ...specsIn(suite.suites ?? [])])

function tallyOf(spec: ReportSpec): Tally {
  const statuses = (spec.tests ?? [])
    .flatMap((test) => test.results ?? [])
    .map((outcome) => outcome.status ?? '')
    .filter((status) => COUNTED.has(status))
  const failures = statuses.filter((status) => status !== 'passed').length
  const name = `${spec.file ?? '?'}:${String(spec.line ?? 0)} › ${spec.title ?? '?'}`
  return { name, runs: statuses.length, failures }
}

const tallySum = (first: Tally, second: Tally): Tally => ({
  name: first.name,
  runs: first.runs + second.runs,
  failures: first.failures + second.failures
})

// Every spec that failed at least once, the most often failing first.
export function flakeTally(report: Report): Tally[] {
  const byName = new Map<string, Tally>()
  for (const tally of specsIn(report.suites ?? []).map(tallyOf)) {
    const seen = byName.get(tally.name)
    byName.set(tally.name, seen === undefined ? tally : tallySum(seen, tally))
  }
  return [...byName.values()]
    .filter((tally) => tally.failures > 0)
    .toSorted((first, second) => second.failures - first.failures)
}

export function flakeMarkdown(tallies: readonly Tally[]): string {
  if (tallies.length === 0) return '### Nightly e2e: every spec passed every repeat\n'
  const rows = tallies.map(
    (tally) => `| ${tally.name} | ${String(tally.failures)} of ${String(tally.runs)} |`
  )
  return [
    '### Nightly e2e: failed at least once',
    '',
    '| spec | failed |',
    '| --- | --- |',
    ...rows,
    ''
  ].join('\n')
}
