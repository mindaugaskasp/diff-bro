import { alignItems } from './alignItems'
import { canonicalForm } from './canonicalForm'
import { isTreeBranch } from './isTreeBranch'
import { isTreeMap } from './isTreeMap'
import { MAX_TREE_DEPTH } from './maxTreeDepth'
import { pushSubtree } from './pushSubtree'
import { renderLeaf } from './renderLeaf'
import { slotAt } from './slotAt'
import type { Slot } from './Slot'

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

// Two lists, or two maps, to go into; null for anything else, and past
// the depth where a branch is read as a leaf.
function branchWalk(...[slot, left, right]: [Slot, unknown, unknown]): (() => void) | null {
  if (slot.depth >= MAX_TREE_DEPTH) return null
  if (Array.isArray(left) && Array.isArray(right))
    return () => {
      compareLists(slot, left, right)
    }
  if (isTreeMap(left) && isTreeMap(right))
    return () => {
      compareMaps(slot, left, right)
    }
  return null
}

// Both sides present. A branch facing a leaf, or a list facing a map, is
// one change and not a merge: going in would pair unrelated things.
export function compareTrees(...[slot, left, right]: [Slot, unknown, unknown]): void {
  const { rows, ...place } = slot
  const walk = branchWalk(slot, left, right)
  if (walk) {
    rows.push({ ...place, status: 'same', isContainer: true })
    walk()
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
