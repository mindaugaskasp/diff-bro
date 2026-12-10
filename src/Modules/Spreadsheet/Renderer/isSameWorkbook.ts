import type { SpreadsheetFile } from './SpreadsheetFile'

const gridOf = (file: SpreadsheetFile | null | undefined): string =>
  JSON.stringify(file?.sheets ?? null)

// What "unchanged on disk" means for a workbook: the grid, never a content string.
export function isSameWorkbook(
  a: SpreadsheetFile | null | undefined,
  b: SpreadsheetFile | null | undefined
): boolean {
  return gridOf(a) === gridOf(b)
}
