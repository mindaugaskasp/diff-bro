// Unused files, exports and dependencies, through knip. What was already unused
// when the check arrived is listed in knipBaseline.mjs; a new finding fails, and
// a listed one that is fixed fails until its line is deleted. `--prune` deletes
// lines; nothing here can add one.
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { KNIP_BASELINE } from './lib/knipBaseline.mjs'
import { knipFindingKeys } from './lib/knipFindings.mjs'
import { packageBin } from './lib/packageBin.mjs'
import { listDrift } from './lib/shrinkOnly.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const BASELINE_FILE = 'scripts/lib/knipBaseline.mjs'

function report() {
  const args = [packageBin('knip'), '--no-progress', '--reporter', 'json']
  try {
    return execFileSync(process.execPath, args, { cwd: root, maxBuffer: 256 * 1024 * 1024 })
  } catch (failure) {
    // It exits non-zero when it finds anything, and the report is still on stdout.
    if (failure.stdout?.length) return failure.stdout
    throw failure
  }
}

const { added, gone } = listDrift(KNIP_BASELINE, knipFindingKeys(JSON.parse(report().toString())))

if (process.argv.includes('--prune')) {
  const kept = KNIP_BASELINE.filter((key) => !gone.includes(key))
  const rows = kept.map((key) => `  '${key}'`).join(',\n')
  writeFileSync(
    fileURLToPath(new URL(`../${BASELINE_FILE}`, import.meta.url)),
    `// Recorded once on 2026-12-10, then only ever shortened: \`<kind> <file> <name>\`.\n// \`node scripts/check-unused.mjs --prune\` drops lines whose finding is fixed.\nexport const KNIP_BASELINE = [\n${rows}\n]\n`
  )
  console.log(`unused: pruned ${gone.length}, ${kept.length} left`)
  process.exit(added.length ? 1 : 0)
}

const findings = [
  ...added.map((key) => `new finding — remove it or use it: ${key}`),
  ...gone.map((key) => `fixed — delete its line from ${BASELINE_FILE} (or run --prune): ${key}`)
]

if (findings.length) {
  console.error(`\nunused: ${findings.length} finding(s)\n`)
  for (const finding of findings) console.error(`  ✗ ${finding}`)
  console.error('')
  process.exit(1)
}

console.log(`unused: ${KNIP_BASELINE.length} known findings, nothing new — clean`)
