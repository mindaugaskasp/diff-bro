import { versionTriple } from './versionTriple'

export type SemverStep = 'major' | 'minor' | 'patch' | 'same' | 'unknown'

// Below 1.0.0 the minor is the breaking position, and a lockfile is full
// of packages that never left 0.x.
const minorStep = (major: number): SemverStep => (major === 0 ? 'major' : 'minor')

// The step between two versions, whichever way it went: a downgrade of a
// major is still a major move.
export function semverStep(from: unknown, until: unknown): SemverStep {
  const [first, second] = [versionTriple(from), versionTriple(until)]
  if (!first || !second) return 'unknown'
  if (first.major !== second.major) return 'major'
  if (first.minor !== second.minor) return minorStep(first.major)
  return first.patch === second.patch ? 'same' : 'patch'
}
