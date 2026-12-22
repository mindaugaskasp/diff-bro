import { diffStructures } from './diffStructures'
import type { StructureReaders } from './StructureReaders'
import { treeComparable } from './treeComparable'
import type { StructureDiff } from './StructureDiff'

interface Side {
  readonly content?: unknown
}

// Two loaded files compared as the format both are, or null where there
// is nothing to compare.
export function structurePairDiff(
  ...[sides, kind, readers]: [readonly [Side, Side], string | null, StructureReaders]
): StructureDiff | null {
  if (kind === null || kind === '') return null
  const left = treeComparable(sides[0], kind, readers)
  const right = treeComparable(sides[1], kind, readers)
  return 'error' in left || 'error' in right ? null : diffStructures(left.tree, right.tree)
}
