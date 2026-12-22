import type { WireSheet } from '../Contract/WireSheetSchema'

export interface SpreadsheetComparable {
  readonly kind: 'spreadsheet'
  readonly sheets: WireSheet[]
}
