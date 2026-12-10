import type { WireSheet } from '../Contract/WireSheetSchema'

// The part of a loaded file this module reads.
export interface SpreadsheetFile {
  readonly kind?: string | undefined
  readonly sheets?: WireSheet[] | undefined
  readonly content?: string | undefined
}

// What a viewer is handed for a file that compares as a grid.
export interface SpreadsheetComparable {
  readonly kind: 'spreadsheet'
  readonly sheets: WireSheet[]
}
