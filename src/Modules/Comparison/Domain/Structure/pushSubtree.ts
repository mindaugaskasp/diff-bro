import { isTreeBranch } from './isTreeBranch'
import { MAX_TREE_DEPTH } from './maxTreeDepth'
import { renderLeaf } from './renderLeaf'
import { slotAt } from './slotAt'
import type { Slot } from './Slot'

function entriesOf(branch: object): [string, unknown][] {
  if (Array.isArray(branch)) return branch.map((child: unknown, index) => [index.toString(), child])
  return Object.entries(branch).toSorted(([first], [second]) => (first < second ? -1 : 1))
}

const leafSides = (
  tree: unknown,
  status: 'added' | 'removed'
): { left: string | undefined; right: string | undefined } => ({
  left: status === 'added' ? undefined : renderLeaf(tree),
  right: status === 'removed' ? undefined : renderLeaf(tree)
})

// One row and, for a branch, every row beneath it, all of one status: a
// whole subtree that came or went.
export function pushSubtree(...[slot, tree, status]: [Slot, unknown, 'added' | 'removed']): void {
  const { rows, ...place } = slot
  const isContainer = isTreeBranch(tree)
  rows.push({ ...place, status, isContainer, ...(isContainer ? {} : leafSides(tree, status)) })
  if (!isTreeBranch(tree) || slot.depth >= MAX_TREE_DEPTH) return
  for (const [key, child] of entriesOf(tree)) pushSubtree(slotAt(slot, key), child, status)
}
