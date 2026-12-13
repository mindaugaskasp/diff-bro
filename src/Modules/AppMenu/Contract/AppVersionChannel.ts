import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// Answered while the window waits: its title and Help menu carry it from the start.
export const appVersionChannel = defineChannel({
  name: 'app:version',
  method: 'appVersion',
  request: z.object({}).optional(),
  response: resultSchema(z.string(), z.never())
})
