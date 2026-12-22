import type { RowEntry, SheetDiff } from '../SheetDiff/SheetDiff'

export interface GridChange {
  readonly key: string
  // Its place among the sheet's aligned rows.
  readonly row: number
  // The display column of a changed cell; null where the whole row came or went.
  readonly column: number | null
}

const ascending = (near: number, far: number): number => near - far

function changedColumns(entry: RowEntry): readonly (number | null)[] {
  if (entry.status === 'same') return []
  const cells = [...entry.changed, ...entry.formulaChanged].toSorted(ascending)
  return entry.status === 'changed' && cells.length > 0 ? cells : [null]
}

// What changed on a sheet, as it is read: row by row, and along each row.
// The sheet is in the key, so another sheet starts from its first change.
export function gridChanges(sheet: Pick<SheetDiff, 'name' | 'rows'> | null): GridChange[] {
  if (!sheet) return []
  return sheet.rows.flatMap((entry, row) =>
    changedColumns(entry).map((column) => ({
      key: `${sheet.name}\0${String(row)}:${String(column)}`,
      row,
      column
    }))
  )
}
