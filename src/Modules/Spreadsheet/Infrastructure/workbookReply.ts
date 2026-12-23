import { z } from '../../../Shared/Kernel/z'
import type { ReaderLimits } from '../Domain/Xlsx/ReaderLimits'
import { XlsxError } from '../Domain/Xlsx/XlsxError'
import type { WorkbookReply } from './WorkbookReplySchema'

type Parse = (bytes: Uint8Array, limits: Partial<ReaderLimits>) => { sheets: unknown[] }

const RequestSchema = z.object({ bytes: z.instanceof(Uint8Array), maxInputBytes: z.number() })

function refusalOf(fault: unknown): WorkbookReply {
  if (fault instanceof XlsxError) return { ok: false, code: fault.code, message: fault.message }
  const message = fault instanceof Error ? fault.message : 'unreadable spreadsheet'
  return { ok: false, code: 'parse', message }
}

// One request answered on the thread: every cap the reader holds is held
// here, where the bytes are inflated and scanned.
export function workbookReply(request: unknown, parse: Parse): WorkbookReply {
  const asked = RequestSchema.safeParse(request)
  if (!asked.success) return { ok: false, code: 'format', message: 'not a workbook request' }
  const { bytes, maxInputBytes } = asked.data
  try {
    return { ok: true, sheets: parse(bytes, { maxInputBytes }).sheets }
  } catch (fault) {
    return refusalOf(fault)
  }
}
