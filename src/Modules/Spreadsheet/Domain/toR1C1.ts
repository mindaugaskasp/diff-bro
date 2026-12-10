import { isOnSheet } from './isOnSheet'
import { mapFormulaReferences } from './mapFormulaReferences'

// An absolute axis has no origin.
function axisText(letter: string, index: number, origin: number | null): string {
  if (origin === null) return `${letter}${String(index)}`
  const delta = index - origin
  return delta === 0 ? letter : `${letter}[${String(delta)}]`
}

// Formula text (no leading =) with every reference in R1C1 form, relative to the
// 0-based cell that holds it: one meaning at two positions is one string.
export function toR1C1(text: string, row: number, column: number): string {
  return mapFormulaReferences(text, (reference) => {
    if (!isOnSheet(reference.column, reference.row)) return reference.written
    const rowText = axisText('R', reference.row, reference.rowPin ? null : row + 1)
    return rowText + axisText('C', reference.column, reference.columnPin ? null : column + 1)
  })
}
