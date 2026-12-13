import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// The day's log, its tail only.
export const readLogChannel = defineChannel({
  name: 'log:read',
  method: 'readLog',
  request: z.object({}).optional(),
  response: resultSchema(z.object({ path: z.string(), content: z.string() }), z.never())
})
