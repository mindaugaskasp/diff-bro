// Import boundaries and cycles, through dependency-cruiser. A boundary violation
// fails outright. A cycle is a ratchet in both directions: a new one fails, and
// a known one that disappears fails until its key is deleted.
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { boundaryFindings, cycleKeysOf } from './lib/importCycles.mjs'
import { KNOWN_CYCLES } from './lib/knownCycles.mjs'
import { packageBin } from './lib/packageBin.mjs'
import { listDrift } from './lib/shrinkOnly.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const KNOWN_FILE = 'scripts/lib/knownCycles.mjs'

function cruise() {
  const args = [
    packageBin('dependency-cruiser', 'depcruise'),
    'src',
    // Tests are cruised so that code only a test uses yet is not an orphan.
    'tests',
    '--config',
    '.dependency-cruiser.mjs',
    '--output-type',
    'json'
  ]
  try {
    return execFileSync(process.execPath, args, { cwd: root, maxBuffer: 256 * 1024 * 1024 })
  } catch (failure) {
    // It exits non-zero when it finds violations, and the report is still on stdout.
    if (failure.stdout?.length) return failure.stdout
    throw failure
  }
}

const { summary } = JSON.parse(cruise().toString())
const { added, gone } = listDrift(KNOWN_CYCLES, cycleKeysOf(summary.violations))

const findings = [
  ...boundaryFindings(summary.violations),
  ...added.map((key) => `new import cycle: ${key}`),
  ...gone.map((key) => `known cycle is gone — delete it from ${KNOWN_FILE}: ${key}`)
]

if (findings.length) {
  console.error(`\narchitecture: ${findings.length} finding(s)\n`)
  for (const finding of findings) console.error(`  ✗ ${finding}`)
  console.error('')
  process.exit(1)
}

console.log(
  `architecture: ${summary.totalCruised} modules, ${KNOWN_CYCLES.length} known cycles, no boundary violations — clean`
)
