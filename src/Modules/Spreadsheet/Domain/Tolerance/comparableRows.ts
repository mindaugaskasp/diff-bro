import { comparableCell } from './comparableCell'
import type { ComparableRow } from './TaggedCell'
import { metaKeyOf } from '../Sheet/metaKeyOf'
import type { Sheet } from '../Sheet/Sheet'
import type { MetaIndex } from '../SheetDiff/SheetDiff'

// The sheet's rows as the diff sees them; the raw grid when nothing is tagged.
export function comparableRows(sheet: Sheet, index: MetaIndex): readonly ComparableRow[] {
  if (index.size === 0) return sheet.rows
  return sheet.rows.map((row, rowAt) =>
    row.map((cell, column) => comparableCell(cell, index.get(metaKeyOf(rowAt, column))))
  )
}
