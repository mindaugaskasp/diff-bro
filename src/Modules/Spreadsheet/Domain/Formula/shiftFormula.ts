import { columnName } from './columnName'
import { isOnSheet } from './isOnSheet'
import { mapFormulaReferences } from './mapFormulaReferences'

// Moves relative references the way Excel expands a shared formula; one pushed off the sheet is #REF!.
export function shiftFormula(text: string, rowDelta: number, columnDelta: number): string {
  if (rowDelta === 0 && columnDelta === 0) return text
  return mapFormulaReferences(text, (reference) => {
    const column = reference.column + (reference.columnPin ? 0 : columnDelta)
    const row = reference.row + (reference.rowPin ? 0 : rowDelta)
    if (!isOnSheet(column, row)) return '#REF!'
    return `${reference.columnPin}${columnName(column - 1)}${reference.rowPin}${String(row)}`
  })
}
