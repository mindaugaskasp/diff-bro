import type { SheetRow } from '../Sheet/SheetRow'
// A cell's text cannot hold it, so ['a','b'] and ['a b',''] stay two keys.
const SEPARATOR = '\u0000'

// Trimmed, never case-folded: ACC-1 and acc-1 are two accounts.
export function compositeKey(row: SheetRow, columns: readonly number[]): string {
  return columns.map((column) => String(row[column] ?? '').trim()).join(SEPARATOR)
}
