import type { Lock, YamlParser } from './Lock'
import { parseLockfile } from './parseLockfile'

interface Side {
  readonly name?: unknown
  readonly content?: unknown
}

// The two sides as a pair of lockfiles, or nothing. Both must parse and be
// of one ecosystem: a package-lock against a go.sum is two dependency
// lists, not a comparison.
const lockOf = (side: Side | null | undefined, parseYaml: YamlParser): Lock | null =>
  side ? parseLockfile(side.content, side.name, parseYaml) : null

export function lockPairOf(
  ...[left, right, parseYaml]: [Side | null | undefined, Side | null | undefined, YamlParser]
): { left: Lock; right: Lock } | null {
  const [first, second] = [lockOf(left, parseYaml), lockOf(right, parseYaml)]
  if (!first || !second) return null
  return first.kind === second.kind ? { left: first, right: second } : null
}
