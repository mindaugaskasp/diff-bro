import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

export const clearLogChannel = defineChannel({
  name: 'log:clear',
  method: 'clearLog',
  request: z.object({}).optional(),
  response: resultSchema(z.null(), z.never())
})
