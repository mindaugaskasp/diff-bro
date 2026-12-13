import { isTreeBranch } from './isTreeBranch'
import { jsonText } from './jsonText'

// A leaf as JSON would write it; a branch shows nothing of its own.
export function renderLeaf(tree: unknown): string {
  return isTreeBranch(tree) ? '' : (jsonText(tree) ?? String(tree))
}
