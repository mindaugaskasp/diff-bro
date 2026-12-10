import type { ComparableCell } from './TaggedCell'
import type { EditStep } from './EditStep'
import { oneSidedRow } from './oneSidedRow'
import { pairedRow } from './pairedRow'
import type { RowSides } from './RowSides'
import type { AlignedRow } from './SheetDiff'
import type { TolerancePolicy } from './TolerancePolicy'

function indicesOf(gap: readonly EditStep[], side: 'left' | 'right'): number[] {
  return gap.flatMap((step) => {
    const index = step[side]
    return index === null ? [] : [index]
  })
}

function queuesByKey(indices: readonly number[], keys: readonly string[]): Map<string, number[]> {
  const queues = new Map<string, number[]>()
  for (const index of indices) {
    const key = keys[index] ?? ''
    queues.set(key, [...(queues.get(key) ?? []), index])
  }
  return queues
}

// One run of unmatched rows: a removed row pairs with an added one of the same
// key, in the order they occur; what is left over is removed, then added.
export function gapEntries(
  gap: readonly EditStep[],
  sides: RowSides,
  policy: TolerancePolicy
): AlignedRow<ComparableCell>[] {
  const added = indicesOf(gap, 'right')
  const queues = queuesByKey(added, sides.rightKeys)
  const taken = new Set<number>()
  const entries = indicesOf(gap, 'left').map((left) => {
    const right = queues.get(sides.leftKeys[left] ?? '')?.shift()
    if (right === undefined) return oneSidedRow('removed', sides.leftRows[left] ?? [], left)
    taken.add(right)
    return pairedRow(sides, { left, right }, policy)
  })
  const leftover = added
    .filter((right) => !taken.has(right))
    .map((right) => oneSidedRow('added', sides.rightRows[right] ?? [], right))
  return [...entries, ...leftover]
}
