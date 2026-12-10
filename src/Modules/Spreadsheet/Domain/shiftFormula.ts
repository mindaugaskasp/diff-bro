import { columnName } from './columnName'
import { isOnSheet } from './isOnSheet'
import { mapFormulaReferences } from './mapFormulaReferences'

// Formula text with every relative reference moved, the way Excel expands a shared
// formula; one pushed off the sheet becomes #REF!.
export function shiftFormula(text: string, rowDelta: number, columnDelta: number): string {
  if (rowDelta === 0 && columnDelta === 0) return text
  return mapFormulaReferences(text, (reference) => {
    const column = reference.column + (reference.columnPin ? 0 : columnDelta)
    const row = reference.row + (reference.rowPin ? 0 : rowDelta)
    if (!isOnSheet(column, row)) return '#REF!'
    return `${reference.columnPin}${columnName(column - 1)}${reference.rowPin}${String(row)}`
  })
}
