import type { SpreadsheetComparable, SpreadsheetFile } from './SpreadsheetFile'

export function workbookComparable(file: SpreadsheetFile): SpreadsheetComparable {
  return { kind: 'spreadsheet', sheets: file.sheets ?? [] }
}
