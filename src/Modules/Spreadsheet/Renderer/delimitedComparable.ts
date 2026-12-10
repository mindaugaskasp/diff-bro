import { DelimitedParser } from '../Domain/DelimitedParser'
import type { SpreadsheetComparable, SpreadsheetFile } from './SpreadsheetFile'

// Sheets pair by name and the two sides are two differently named files, so the
// one sheet a delimited file makes carries the same name on both.
const SHEET_NAME = 'Data'

export function delimitedComparable(
  file: SpreadsheetFile,
  delimiter: string
): SpreadsheetComparable {
  const { rows, isTruncated } = new DelimitedParser(delimiter).parse(file.content ?? '')
  const sheet = { name: SHEET_NAME, rows, cells: [], hiddenRows: [], truncated: isTruncated }
  return { kind: 'spreadsheet', sheets: [sheet] }
}
