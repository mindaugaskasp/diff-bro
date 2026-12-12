import { alignItems } from './alignItems'
import { canonicalForm } from './canonicalForm'
import { isTreeBranch } from './isTreeBranch'
import { isTreeMap } from './isTreeMap'
import { MAX_TREE_DEPTH } from './maxTreeDepth'
import { pushSubtree } from './pushSubtree'
import { renderLeaf } from './renderLeaf'
import { type Slot, slotAt } from './slotAt'

const MISSING = Symbol('missing')

function typeOf(tree: unknown): string {
  if (tree === null) return 'null'
  return Array.isArray(tree) ? 'array' : typeof tree
}

// One child slot: on both sides, or come or gone whole.
function comparePair(...[slot, left, right]: [Slot, unknown, unknown]): void {
  if (left === MISSING) pushSubtree(slot, right, 'added')
  else if (right === MISSING) pushSubtree(slot, left, 'removed')
  else compareTrees(slot, left, right)
}

const memberAt = (items: readonly unknown[], index: number): unknown =>
  index < 0 ? MISSING : items[index]

// Labelled by place in the merged list and not by either side's position:
// an item put in would carry the position of the one it displaced, and two
// rows would share a path.
function compareLists(
  ...[slot, left, right]: [Slot, readonly unknown[], readonly unknown[]]
): void {
  for (const [place, [row, column]] of alignItems(left, right).entries()) {
    comparePair(slotAt(slot, place.toString()), memberAt(left, row), memberAt(right, column))
  }
}

type Fields = Readonly<Record<string, unknown>>

// Its own keys only: a map inherits toString, which is no key of the document.
const fieldAt = (fields: Fields, key: string): unknown =>
  Object.hasOwn(fields, key) ? fields[key] : MISSING

function compareMaps(...[slot, left, right]: [Slot, Fields, Fields]): void {
  const keys = [...new Set([...Object.keys(left), ...Object.keys(right)])].toSorted()
  for (const key of keys) comparePair(slotAt(slot, key), fieldAt(left, key), fieldAt(right, key))
}

// Whether both are lists, or both are maps, with room left to go deeper.
function isSameShape(...[left, right, depth]: [unknown, unknown, number]): boolean {
  const isPair = isTreeBranch(left) && isTreeBranch(right)
  return isPair && Array.isArray(left) === Array.isArray(right) && depth < MAX_TREE_DEPTH
}

function compareBranches(...[slot, left, right]: [Slot, unknown, unknown]): void {
  if (Array.isArray(left) && Array.isArray(right)) compareLists(slot, left, right)
  else if (isTreeMap(left) && isTreeMap(right)) compareMaps(slot, left, right)
}

// Both sides present. A branch facing a leaf, or a list facing a map, is
// one change and not a merge: going in would pair unrelated things.
export function compareTrees(...[slot, left, right]: [Slot, unknown, unknown]): void {
  const { rows, ...place } = slot
  if (isSameShape(left, right, slot.depth)) {
    rows.push({ ...place, status: 'same', isContainer: true })
    compareBranches(slot, left, right)
    return
  }
  const status = canonicalForm(left) === canonicalForm(right) ? 'same' : 'changed'
  const isContainer = isTreeBranch(left) || isTreeBranch(right)
  const sides = { left: renderLeaf(left), right: renderLeaf(right) }
  rows.push({
    ...place,
    status,
    isContainer,
    ...sides,
    leftType: typeOf(left),
    rightType: typeOf(right)
  })
}
