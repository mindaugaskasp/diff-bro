import { WorkbookReaderService } from './Application/WorkbookReaderService'
import { toWireSheet } from './Contract/toWireSheet'
import type { WireSheet } from './Contract/WireSheetSchema'
import { FflateArchiveAdapter } from './Infrastructure/FflateArchiveAdapter'
import { SaxenXmlAdapter } from './Infrastructure/SaxenXmlAdapter'
import { serveWorkbooks } from './Infrastructure/serveWorkbooks'
import { WorkbookWorkerGateway } from './Infrastructure/WorkbookWorkerGateway'
import type { WorkbookWorkerPorts } from './Infrastructure/WorkbookWorkerPorts'
import type { ReaderLimits } from './Domain/Xlsx/ReaderLimits'

const reader = new WorkbookReaderService(new FflateArchiveAdapter(), new SaxenXmlAdapter())

// Throws an XlsxError when the bytes are refused.
export function parseXlsx(
  bytes: Uint8Array,
  limits: Partial<ReaderLimits> = {}
): { sheets: WireSheet[] } {
  return { sheets: reader.parse(bytes, limits).sheets.map(toWireSheet) }
}

type ThreadPorts = Omit<WorkbookWorkerPorts, 'parseHere'>
type SheetsOffThread = (bytes: Uint8Array, maxInputBytes: number) => Promise<unknown[]>

// parseXlsx on a thread running answerWorkbooks. Rejects with an XlsxError.
export function startWorkbookThreads(ports: ThreadPorts): SheetsOffThread {
  const gateway = new WorkbookWorkerGateway({
    ...ports,
    parseHere: (bytes, maxInputBytes): unknown[] => parseXlsx(bytes, { maxInputBytes }).sheets
  })
  return async (bytes, maxInputBytes) => gateway.sheets(bytes, maxInputBytes)
}

export function answerWorkbooks(port: Parameters<typeof serveWorkbooks>[0]): void {
  serveWorkbooks(port, parseXlsx)
}
