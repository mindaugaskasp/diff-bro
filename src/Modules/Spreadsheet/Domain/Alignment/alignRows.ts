import { alignSides } from './alignSides'
import { rowKey } from './rowKey'
import type { SideRow } from './SideRow'
import type { ComparableCell, ComparableRow } from '../Tolerance/TaggedCell'
import type { AlignChoices } from '../SheetDiff/AlignChoices'
import type { AlignedRow } from '../SheetDiff/AlignedRow'

function sideRowsOf(rows: readonly ComparableRow[], keyColumn: number): SideRow<ComparableCell>[] {
  return rows.map((row, index) => ({
    index,
    compared: row,
    shown: row,
    key: rowKey(row, keyColumn)
  }))
}

// A gap's rows pair by the text of the key column.
export function alignRows(
  leftRows: readonly ComparableRow[],
  rightRows: readonly ComparableRow[],
  choices: AlignChoices = {}
): AlignedRow<ComparableCell>[] {
  const keyColumn = choices.keyColumn ?? 0
  const sides = { left: sideRowsOf(leftRows, keyColumn), right: sideRowsOf(rightRows, keyColumn) }
  return alignSides(sides, choices)
}
