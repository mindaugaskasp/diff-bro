import { comparableCell } from './comparableCell'
import type { ComparableRow } from './TaggedCell'
import { metaKeyOf } from '../Sheet/metaKeyOf'
import type { MetaIndex } from '../SheetDiff/SheetDiff'
import type { SheetRow } from '../Sheet/SheetRow'

// The row as the diff sees it; the raw row when nothing on the sheet is tagged.
export function comparableRow(row: SheetRow, rowAt: number, index: MetaIndex): ComparableRow {
  if (index.size === 0) return row
  return row.map((cell, column) => comparableCell(cell, index.get(metaKeyOf(rowAt, column))))
}
