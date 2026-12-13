import type { Rows } from '../SheetDiff/SheetDiff'

// A cell's text cannot hold it, so ['a','b'] and ['a b',''] stay two keys.
const SEPARATOR = '\u0000'

// Trimmed, never case-folded: ACC-1 and acc-1 are two accounts.
export function compositeKeys(rows: Rows, columns: readonly number[]): string[] {
  return rows.map((row) =>
    columns.map((column) => String(row[column] ?? '').trim()).join(SEPARATOR)
  )
}
