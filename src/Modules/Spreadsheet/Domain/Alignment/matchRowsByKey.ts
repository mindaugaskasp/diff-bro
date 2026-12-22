import { oneSidedRow } from './oneSidedRow'
import { pairedRow } from './pairedRow'
import type { RowSides } from './RowSides'
import type { SideRow } from './SideRow'
import type { TolerancePolicy } from '../Tolerance/TolerancePolicy'
import type { AlignedRow } from '../SheetDiff/AlignedRow'

export interface KeyedRows<TCell> {
  readonly rows: AlignedRow<TCell>[]
  // Keys that repeat on either side, and so cannot say which row is which.
  readonly duplicateKeys: number
}

type Queues<TCell> = ReadonlyMap<string, readonly SideRow<TCell>[]>

interface Pairing<TCell> {
  readonly left: SideRow<TCell> | null
  readonly right: SideRow<TCell>
}

function queuesOf<TCell>(rows: readonly SideRow<TCell>[]): Map<string, SideRow<TCell>[]> {
  const queues = new Map<string, SideRow<TCell>[]>()
  for (const row of rows) queues.set(row.key, [...(queues.get(row.key) ?? []), row])
  return queues
}

function duplicateCount<TCell>(left: Queues<TCell>, right: Queues<TCell>): number {
  const repeated = [...left, ...right].filter(([, queue]) => queue.length > 1)
  return new Set(repeated.map(([key]) => key)).size
}

// For each right row, the left row of the same key: the nth occurrence takes the nth.
function pairingsOf<TCell>(
  leftQueues: Queues<TCell>,
  rights: readonly SideRow<TCell>[]
): Pairing<TCell>[] {
  const taken = new Map<string, number>()
  return rights.map((right) => {
    const nth = taken.get(right.key) ?? 0
    taken.set(right.key, nth + 1)
    return { left: leftQueues.get(right.key)?.[nth] ?? null, right }
  })
}

// Display order follows the right file; a removed row is emitted just before the next surviving left row.
export function matchRowsByKey<TCell>(
  sides: RowSides<TCell>,
  policy: TolerancePolicy
): KeyedRows<TCell> {
  const leftQueues = queuesOf(sides.left)
  const pairings = pairingsOf(leftQueues, sides.right)
  const matched = new Set(pairings.map((pairing) => pairing.left))
  let cursor = 0
  const removedBefore = (limit: number): AlignedRow<TCell>[] => {
    const removed = sides.left
      .slice(cursor, limit)
      .filter((left) => !matched.has(left))
      .map((left) => oneSidedRow('removed', left.shown, left.index))
    cursor = Math.max(cursor, limit)
    return removed
  }
  const rows = pairings.flatMap(({ left, right }) => {
    if (left === null) return [oneSidedRow('added', right.shown, right.index)]
    return [...removedBefore(left.index), pairedRow(left, right, policy)]
  })
  return {
    rows: [...rows, ...removedBefore(sides.left.length)],
    duplicateKeys: duplicateCount(leftQueues, queuesOf(sides.right))
  }
}
