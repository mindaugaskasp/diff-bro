import { SHEET_BOUNDS } from '../Formula/sheetBounds'

// Columns stop at XFD, so a coordinate packs into one integer.
export function metaKeyOf(row: number, column: number): number {
  return row * SHEET_BOUNDS.columns + column
}
