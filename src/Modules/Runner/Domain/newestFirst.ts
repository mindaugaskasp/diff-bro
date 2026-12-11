import type { Program } from './Program'

function partsOf(version: string): number[] {
  return version.split('.').map(Number)
}

function byVersion(one: Program, other: Program): number {
  const [left, right] = [partsOf(one.version), partsOf(other.version)]
  const differing = left.findIndex((part, index) => part !== right[index])
  return differing === -1 ? 0 : (right[differing] ?? 0) - (left[differing] ?? 0)
}

// Each version part compared as a number: 3.12 is newer than 3.9.
export function newestFirst(programs: readonly Program[]): Program[] {
  return programs.toSorted(byVersion)
}
