import { numberedRows } from './numberedRows'

// One row moved to the slot the pointer is over, and the list renumbered. The
// slot is an index in the list before the move, so dragging down has to
// account for the row that left: without it the row lands one place short.
export function movedRows<TRow extends object>(
  rows: readonly TRow[],
  fromIndex: number,
  toIndex: number
): (TRow & { order: number })[] {
  const moving = rows[fromIndex]
  if (moving === undefined) return numberedRows(rows)
  const others = rows.filter((_row, index) => index !== fromIndex)
  const slot = toIndex > fromIndex ? toIndex - 1 : toIndex
  const landing = Math.max(0, Math.min(others.length, slot))
  return numberedRows([...others.slice(0, landing), moving, ...others.slice(landing)])
}
