import { SHEET_BOUNDS } from './sheetBounds'

// Both are counted from 1.
export function isOnSheet(column: number, row: number): boolean {
  return column >= 1 && row >= 1 && column <= SHEET_BOUNDS.columns && row <= SHEET_BOUNDS.rows
}
