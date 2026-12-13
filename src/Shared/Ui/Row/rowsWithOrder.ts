import type { Ordered } from './Ordered'

// Every row with an order, filling only what is missing. A list from before
// ordering existed keeps the order it was shown in.
export function rowsWithOrder<TRow extends Ordered>(rows: readonly TRow[]): TRow[] {
  return rows.map((row, shownAt) => (Number.isFinite(row.order) ? row : { ...row, order: shownAt }))
}
