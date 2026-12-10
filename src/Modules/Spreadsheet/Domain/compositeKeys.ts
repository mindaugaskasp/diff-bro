import type { Rows } from './SheetDiff'

// A cell's text cannot hold it, so ['a','b'] and ['a b',''] stay two keys.
const SEPARATOR = '\u0000'

// One pairing key per row, from that side's own column indices. Trimmed, since a
// trailing space is not a different account; never case-folded, since ACC-1 and
// acc-1 are two accounts.
export function compositeKeys(rows: Rows, columns: readonly number[]): string[] {
  return rows.map((row) =>
    columns.map((column) => String(row[column] ?? '').trim()).join(SEPARATOR)
  )
}
