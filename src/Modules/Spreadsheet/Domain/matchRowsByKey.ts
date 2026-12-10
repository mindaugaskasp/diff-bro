import { oneSidedRow } from './oneSidedRow'
import { pairedRow } from './pairedRow'
import type { RowSides } from './RowSides'
import type { AlignedRow } from './SheetDiff'
import type { ComparableCell } from './TaggedCell'
import type { TolerancePolicy } from './TolerancePolicy'

export interface KeyedRows {
  readonly rows: AlignedRow<ComparableCell>[]
  // Keys that repeat on either side, and so cannot say which row is which.
  readonly duplicateKeys: number
}

type Queues = ReadonlyMap<string, readonly number[]>

function queuesOf(keys: readonly string[]): Map<string, number[]> {
  const queues = new Map<string, number[]>()
  for (const [index, key] of keys.entries()) queues.set(key, [...(queues.get(key) ?? []), index])
  return queues
}

function duplicateCount(left: Queues, right: Queues): number {
  const repeated = [...left, ...right].filter(([, queue]) => queue.length > 1)
  return new Set(repeated.map(([key]) => key)).size
}

// For each right row, the left row of the same key: the nth occurrence takes the nth.
function leftMatches(leftQueues: Queues, rightKeys: readonly string[]): (number | null)[] {
  const taken = new Map<string, number>()
  return rightKeys.map((key) => {
    const nth = taken.get(key) ?? 0
    taken.set(key, nth + 1)
    return leftQueues.get(key)?.[nth] ?? null
  })
}

// Pairs two sheets' rows by key across the whole sheet. Display order follows the
// right file, with a removed row emitted just before the first surviving left row
// that followed it, so it keeps its context.
export function matchRowsByKey(sides: RowSides, policy: TolerancePolicy): KeyedRows {
  const leftQueues = queuesOf(sides.leftKeys)
  const matches = leftMatches(leftQueues, sides.rightKeys)
  const matched = new Set(matches)
  let cursor = 0
  const removedBefore = (limit: number): AlignedRow<ComparableCell>[] => {
    const removed: AlignedRow<ComparableCell>[] = []
    for (; cursor < limit; cursor++) {
      if (!matched.has(cursor))
        removed.push(oneSidedRow('removed', sides.leftRows[cursor] ?? [], cursor))
    }
    return removed
  }
  const rows = sides.rightRows.flatMap((row, right) => {
    const left = matches[right] ?? null
    if (left === null) return [oneSidedRow('added', row, right)]
    return [...removedBefore(left), pairedRow(sides, { left, right }, policy)]
  })
  return {
    rows: [...rows, ...removedBefore(sides.leftRows.length)],
    duplicateKeys: duplicateCount(leftQueues, queuesOf(sides.rightKeys))
  }
}
