import type { WireSheet } from '../Contract/WireSheetSchema'

export interface SpreadsheetFile {
  readonly kind?: string | undefined
  readonly sheets?: WireSheet[] | undefined
  readonly content?: string | undefined
}
