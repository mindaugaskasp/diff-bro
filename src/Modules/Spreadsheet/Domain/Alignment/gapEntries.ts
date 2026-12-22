import type { EditStep } from './EditStep'
import { oneSidedRow } from './oneSidedRow'
import { pairedRow } from './pairedRow'
import type { SideRow } from './SideRow'
import type { TolerancePolicy } from '../Tolerance/TolerancePolicy'
import type { AlignedRow } from '../SheetDiff/AlignedRow'

function rowsOf<TCell>(
  gap: readonly EditStep<SideRow<TCell>>[],
  side: 'left' | 'right'
): SideRow<TCell>[] {
  return gap.flatMap((step) => {
    const row = step[side]
    return row === null ? [] : [row]
  })
}

function queuesByKey<TCell>(rows: readonly SideRow<TCell>[]): Map<string, SideRow<TCell>[]> {
  const queues = new Map<string, SideRow<TCell>[]>()
  for (const row of rows) queues.set(row.key, [...(queues.get(row.key) ?? []), row])
  return queues
}

// A removed row pairs with an added one of the same key, in order of occurrence.
export function gapEntries<TCell>(
  gap: readonly EditStep<SideRow<TCell>>[],
  policy: TolerancePolicy
): AlignedRow<TCell>[] {
  const added = rowsOf(gap, 'right')
  const queues = queuesByKey(added)
  const taken = new Set<SideRow<TCell>>()
  const entries = rowsOf(gap, 'left').map((left) => {
    const right = queues.get(left.key)?.shift()
    if (right === undefined) return oneSidedRow('removed', left.shown, left.index)
    taken.add(right)
    return pairedRow(left, right, policy)
  })
  const leftover = added
    .filter((right) => !taken.has(right))
    .map((right) => oneSidedRow('added', right.shown, right.index))
  return [...entries, ...leftover]
}
