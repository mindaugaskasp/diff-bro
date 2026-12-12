import { z } from '../../../Shared/Kernel/z'

const named = { path: z.string(), name: z.string(), size: z.number() }

// A file as a window is handed it: text, a workbook's sheets, or only what
// names a file too large to hold. Null when the person declined a large one
// or closed the dialog.
export const ServedFileSchema = z
  .union([
    z.object({ ...named, content: z.string(), encoding: z.string() }),
    z.object({ ...named, kind: z.literal('streamed') }),
    z.object({ ...named, kind: z.literal('spreadsheet'), sheets: z.array(z.unknown()) })
  ])
  .nullable()
