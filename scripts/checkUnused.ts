// Unused files, exports and dependencies, through knip. What was already unused
// when the check arrived is listed in knipBaseline.ts; a new finding fails, and
// a listed one that is fixed fails until its line is deleted. `--prune` deletes
// lines; nothing here can add one.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { failWith } from './lib/failWith.ts'
import { KNIP_BASELINE } from './lib/knipBaseline.ts'
import { KnipReportSchema, knipFindingKeys } from './lib/knipFindings.ts'
import { packageBin } from './lib/packageBin.ts'
import { keyDrift } from './lib/shrinkOnly.ts'
import { stdoutOf } from './lib/stdoutOf.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const BASELINE_FILE = 'scripts/lib/knipBaseline.ts'

function baselineSource(kept: readonly string[]): string {
  const rows = kept.length === 0 ? '' : `\n${kept.map((key) => `  '${key}'`).join(',\n')}\n`
  return [
    '// Recorded once on 2026-12-10, then only ever shortened: `<kind> <file> <name>`.',
    '// `node scripts/checkUnused.ts --prune` drops lines whose finding is fixed.',
    `export const KNIP_BASELINE: readonly string[] = [${rows}]\n`
  ].join('\n')
}

function prune(added: readonly string[], gone: readonly string[]): never {
  const kept = KNIP_BASELINE.filter((key) => !gone.includes(key))
  writeFileSync(join(root, BASELINE_FILE), baselineSource(kept))
  console.log(`unused: pruned ${String(gone.length)}, ${String(kept.length)} left`)
  process.exit(added.length > 0 ? 1 : 0)
}

const report: unknown = JSON.parse(
  stdoutOf(packageBin('knip'), ['--no-progress', '--reporter', 'json'], root)
)
const { added, gone } = keyDrift(KNIP_BASELINE, knipFindingKeys(KnipReportSchema.parse(report)))

if (process.argv.includes('--prune')) prune(added, gone)

const findings = [
  ...added.map((key) => `new finding — remove it or use it: ${key}`),
  ...gone.map((key) => `fixed — delete its line from ${BASELINE_FILE} (or run --prune): ${key}`)
]
failWith(`unused: ${String(findings.length)} finding(s)`, findings)
console.log(`unused: ${String(KNIP_BASELINE.length)} known findings, nothing new — clean`)
