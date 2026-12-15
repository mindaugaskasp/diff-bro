import { DelimitedParser } from '../Domain/Delimited/DelimitedParser'
import type { SpreadsheetComparable, SpreadsheetFile } from './SpreadsheetFile'

// Sheets pair by name and the two sides are differently named files, so the name is fixed.
const SHEET_NAME = 'Data'

export function delimitedComparable(
  file: SpreadsheetFile,
  delimiter: string
): SpreadsheetComparable {
  const { rows, isTruncated } = new DelimitedParser(delimiter).parse(file.content ?? '')
  const sheet = { name: SHEET_NAME, rows, cells: [], hiddenRows: [], truncated: isTruncated }
  return { kind: 'spreadsheet', sheets: [sheet] }
}
