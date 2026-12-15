import type { Program } from './Program'

function partsOf(version: string): number[] {
  return version.split('.').map(Number)
}

// A part the other version lacks counts as zero.
function byVersion(one: Program, other: Program): number {
  const theirs = partsOf(other.version)
  const steps = partsOf(one.version).map((part, index) => (theirs[index] ?? 0) - part)
  return steps.find((step) => step !== 0) ?? 0
}

// Each version part compared as a number: 3.12 is newer than 3.9.
export function newestFirst(programs: readonly Program[]): Program[] {
  return programs.toSorted(byVersion)
}
