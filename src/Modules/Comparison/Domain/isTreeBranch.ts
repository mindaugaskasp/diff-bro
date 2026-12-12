import { isTreeMap } from './isTreeMap'

// A map or a list: what holds other things and no value of its own.
export function isTreeBranch(tree: unknown): tree is object {
  return Array.isArray(tree) || isTreeMap(tree)
}
