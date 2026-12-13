import { WorkbookReaderService } from './Application/WorkbookReaderService'
import { toWireSheet } from './Contract/toWireSheet'
import type { WireSheet } from './Contract/WireSheetSchema'
import type { ReaderLimits } from './Domain/Xlsx/readerDefaults'
import { FflateArchiveAdapter } from './Infrastructure/FflateArchiveAdapter'
import { SaxenXmlAdapter } from './Infrastructure/SaxenXmlAdapter'

const reader = new WorkbookReaderService(new FflateArchiveAdapter(), new SaxenXmlAdapter())

// Throws an XlsxError when the bytes are refused.
export function parseXlsx(
  bytes: Uint8Array,
  limits: Partial<ReaderLimits> = {}
): { sheets: WireSheet[] } {
  return { sheets: reader.parse(bytes, limits).sheets.map(toWireSheet) }
}
