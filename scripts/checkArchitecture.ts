// Import boundaries and cycles, through dependency-cruiser. A boundary violation
// fails outright. A cycle is a ratchet in both directions: a new one fails, and
// a known one that disappears fails until its key is deleted.
import { fileURLToPath } from 'node:url'
import { z } from '../src/Shared/Kernel/z.ts'
import { failWith } from './lib/failWith.ts'
import { ViolationSchema, boundaryFindings, cycleKeysOf } from './lib/importCycles.ts'
import { KNOWN_CYCLES } from './lib/knownCycles.ts'
import { packageBin } from './lib/packageBin.ts'
import { keyDrift } from './lib/shrinkOnly.ts'
import { stdoutOf } from './lib/stdoutOf.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const KNOWN_FILE = 'scripts/lib/knownCycles.ts'

const CruiseSchema = z.object({
  summary: z.object({ violations: z.array(ViolationSchema), totalCruised: z.number() })
})

// Tests are cruised so that code only a test uses yet is not an orphan.
const CRUISE_ARGS = ['src', 'tests', '--config', '.dependency-cruiser.ts', '--output-type', 'json']
const report: unknown = JSON.parse(
  stdoutOf(packageBin('dependency-cruiser', 'depcruise'), CRUISE_ARGS, root)
)
const { summary } = CruiseSchema.parse(report)
const { added, gone } = keyDrift(KNOWN_CYCLES, cycleKeysOf(summary.violations))

const findings = [
  ...boundaryFindings(summary.violations),
  ...added.map((key) => `new import cycle: ${key}`),
  ...gone.map((key) => `known cycle is gone — delete it from ${KNOWN_FILE}: ${key}`)
]
failWith(`architecture: ${String(findings.length)} finding(s)`, findings)

console.log(
  `architecture: ${String(summary.totalCruised)} modules, ${String(KNOWN_CYCLES.length)} known cycles, no boundary violations — clean`
)
