import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// A page's own failure. Only these three fields are read, whatever else it
// sends; the log truncates each rather than refuse the entry.
export const logErrorChannel = defineChannel({
  name: 'log:error',
  method: 'logError',
  request: z
    .object({ message: z.unknown(), stack: z.unknown(), context: z.unknown() })
    .partial()
    .optional(),
  response: resultSchema(z.null(), z.never())
})
