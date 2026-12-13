import { headerPairing } from '../Alignment/headerPairing'
import { oneSidedRow } from '../Alignment/oneSidedRow'
import type { Sheet } from '../Sheet/Sheet'
import type { SheetDiff } from './SheetDiff'
import { sheetStateOf } from './sheetStateOf'
import { totalsOf } from './totalsOf'

export function oneSidedDiff(sheet: Sheet, side: 'left' | 'right'): SheetDiff {
  const isLeft = side === 'left'
  const status = isLeft ? 'removed' : 'added'
  const rows = sheet.rows.map((row, index) => ({
    ...oneSidedRow(status, row, index),
    formulaChanged: []
  }))
  return {
    name: sheet.name,
    present: side,
    rows,
    columns: (isLeft ? headerPairing(sheet.rows, []) : headerPairing([], sheet.rows)).columns,
    columnsAdded: 0,
    columnsRemoved: 0,
    headerRows: null,
    duplicateKeys: 0,
    ...totalsOf(rows),
    ...(isLeft ? sheetStateOf(sheet, null) : sheetStateOf(null, sheet))
  }
}
