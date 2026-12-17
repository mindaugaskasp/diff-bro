export interface CheckRun {
  readonly name: string
  readonly conclusion: string | null
}

export interface ReleaseVerdict {
  readonly isVerified: boolean
  readonly why: string
}

// Read by hand: the gate runs before any npm install, so no package is there to parse with.
const hasKey = <TKey extends string>(body: unknown, key: TKey): body is Record<TKey, unknown> =>
  typeof body === 'object' && body !== null && key in body

function rowsOf(body: unknown, key: string): readonly unknown[] {
  const rows: unknown = hasKey(body, key) ? body[key] : undefined
  if (!Array.isArray(rows)) throw new Error(`GitHub answered without ${key}`)
  return rows
}

function runStatusOf(run: unknown): string {
  if (!hasKey(run, 'status') || typeof run.status !== 'string')
    throw new Error('a workflow run has no status')
  return run.status
}

function checkRunOf(run: unknown): CheckRun {
  if (!hasKey(run, 'name') || !hasKey(run, 'conclusion'))
    throw new Error('a check run is cut short')
  const { name, conclusion } = run
  if (typeof name !== 'string') throw new Error('a check run has no name')
  if (conclusion !== null && typeof conclusion !== 'string')
    throw new Error(`${name} has no readable conclusion`)
  return { name, conclusion }
}

export const runStatuses = (body: unknown): string[] =>
  rowsOf(body, 'workflow_runs').map(runStatusOf)

export const checkRunsOf = (body: unknown): CheckRun[] => rowsOf(body, 'check_runs').map(checkRunOf)

const OURS = /^(check|packaged|e2e)\b/
// Every part of ci.yml's check matrix by name: one missing part is untested code.
const REQUIRED = [
  'check (ubuntu, guards)',
  'check (ubuntu, tests)',
  'check (windows, guards)',
  'check (windows, tests 1/2)',
  'check (windows, tests 2/2)',
  'packaged',
  'e2e ('
]

// Judges CI on the tagged commit itself, so nothing is assumed about how it was merged.
export function releaseVerdict(checkRuns: readonly CheckRun[]): ReleaseVerdict {
  const ours = checkRuns.filter((run) => OURS.test(run.name))
  const missing = REQUIRED.filter((prefix) => !ours.some((run) => run.name.startsWith(prefix)))
  if (missing.length > 0) return { isVerified: false, why: `CI did not run: ${missing.join(', ')}` }
  const notGreen = ours.filter((run) => run.conclusion !== 'success').map((run) => run.name)
  if (notGreen.length > 0) return { isVerified: false, why: `not green: ${notGreen.join(', ')}` }
  return { isVerified: true, why: `CI passed ${String(ours.length)} jobs on this commit` }
}
