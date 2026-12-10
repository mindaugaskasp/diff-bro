import type { SpreadsheetFile } from './SpreadsheetFile'

// Only main marks a file as a spreadsheet, after it has parsed one.
export function isWorkbookFile(file: SpreadsheetFile | null | undefined): boolean {
  return file?.kind === 'spreadsheet'
}
