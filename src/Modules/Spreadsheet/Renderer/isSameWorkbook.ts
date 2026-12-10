import type { SpreadsheetFile } from './SpreadsheetFile'

const gridOf = (file: SpreadsheetFile | null | undefined): string =>
  JSON.stringify(file?.sheets ?? null)

// The grid, never a content string.
export function isSameWorkbook(
  a: SpreadsheetFile | null | undefined,
  b: SpreadsheetFile | null | undefined
): boolean {
  return gridOf(a) === gridOf(b)
}
