import type { Ordered } from './Ordered'
import { rowsWithOrder } from './rowsWithOrder'

// A group in the reader's order. Rows from before ordering existed are
// numbered by the order the list used to show them in.
export function orderedRows<TRow extends Ordered>(
  rows: readonly TRow[],
  shownOrder: (first: TRow, second: TRow) => number
): TRow[] {
  const numbered = rowsWithOrder(rows.toSorted(shownOrder))
  return numbered.toSorted((first, second) => Number(first.order) - Number(second.order))
}
