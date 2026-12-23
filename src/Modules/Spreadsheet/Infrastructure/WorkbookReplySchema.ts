import { z } from '../../../Shared/Kernel/z'
import type { XlsxErrorCode } from '../Domain/Xlsx/XlsxError'

const CODES = ['bomb', 'unzip', 'format', 'parse', 'doctype'] as const satisfies XlsxErrorCode[]

export const WorkbookReplySchema = z.union([
  z.object({ ok: z.literal(true), sheets: z.array(z.unknown()) }),
  z.object({ ok: z.literal(false), code: z.enum(CODES), message: z.string() })
])

export type WorkbookReply = z.infer<typeof WorkbookReplySchema>
