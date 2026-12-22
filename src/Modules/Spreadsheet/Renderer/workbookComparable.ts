import type { SpreadsheetFile } from './SpreadsheetFile'
import type { SpreadsheetComparable } from './SpreadsheetComparable'

export function workbookComparable(file: SpreadsheetFile): SpreadsheetComparable {
  return { kind: 'spreadsheet', sheets: file.sheets ?? [] }
}
