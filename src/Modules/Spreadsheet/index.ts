import { WorkbookReaderService } from './Application/WorkbookReaderService'
import { toWireSheet } from './Contract/toWireSheet'
import type { WireSheet } from './Contract/WireSheetSchema'
import type { ReaderLimits } from './Domain/readerDefaults'
import { inflateArchive } from './Infrastructure/inflateArchive'
import { scanXml } from './Infrastructure/scanXml'

const reader = new WorkbookReaderService(inflateArchive, scanXml)

// Throws an XlsxError when the bytes are refused.
export function parseXlsx(
  bytes: Uint8Array,
  limits: Partial<ReaderLimits> = {}
): { sheets: WireSheet[] } {
  return { sheets: reader.parse(bytes, limits).sheets.map(toWireSheet) }
}
