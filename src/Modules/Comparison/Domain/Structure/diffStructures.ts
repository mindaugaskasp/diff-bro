import { compareTrees } from './compareTrees'
import { MAX_TREE_ROWS } from './maxTreeRows'
import type { TreeRow } from './TreeRow'
import type { StructureDiff } from './StructureDiff'

// Two parsed documents as the tree of what differs. Both were read into
// plain trees first, so key order and formatting are gone before anything
// is compared.
export function diffStructures(left: unknown, right: unknown): StructureDiff {
  const rows: TreeRow[] = []
  compareTrees({ rows, label: '', path: null, parent: null, depth: -1 }, left, right)
  // The root row is scaffolding, unless the whole document is a leaf: then
  // it is the one thing there is to say.
  const body = rows.filter((row) => row.path !== null || !row.isContainer)
  const stats = { added: 0, removed: 0, changed: 0 }
  for (const row of body) {
    if (row.status !== 'same') stats[row.status] += 1
  }
  const hiddenCount = Math.max(0, body.length - MAX_TREE_ROWS)
  return { rows: body.slice(0, MAX_TREE_ROWS), hiddenCount, stats }
}
