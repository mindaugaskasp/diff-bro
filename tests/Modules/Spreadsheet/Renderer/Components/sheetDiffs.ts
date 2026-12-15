import type { WireSheet } from '../../../../../src/Modules/Spreadsheet/Contract/WireSheetSchema'
import type { SheetDiff } from '../../../../../src/Modules/Spreadsheet/Domain/SheetDiff/SheetDiff'
import { diffWorkbooks } from '../../../../../src/Modules/Spreadsheet/Renderer/diffWorkbooks'

// The one sheet two workbooks are compared on, as the viewer receives it.
export function sheetDiffOf(left: readonly WireSheet[], right: readonly WireSheet[]): SheetDiff {
  const [first] = diffWorkbooks(left, right)
  if (!first) throw new Error('neither workbook has a sheet')
  return first
}

export const QUARTERS: WireSheet = {
  name: 'Sales',
  rows: [
    ['Region', 'Q1', 'Q2'],
    ['North', 10, 20],
    ['South', 30, 40]
  ]
}
