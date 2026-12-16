import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// A window names a format and a display name; main decides the extension
// and asks the person where the file goes.
export const exportTextChannel = defineChannel({
  name: 'diff:exportFile',
  method: 'exportText',
  request: z.object({
    text: z.unknown().optional(),
    name: z.unknown().optional(),
    format: z.unknown().optional()
  }),
  response: resultSchema(
    z.object({ path: z.string() }),
    z.enum(['bad-args', 'cancelled', 'not-written'])
  )
})
