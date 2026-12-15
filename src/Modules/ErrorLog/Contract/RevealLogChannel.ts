import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// Main names the file: the day's log, or its folder when there is none yet.
export const revealLogChannel = defineChannel({
  name: 'log:reveal',
  method: 'revealLog',
  request: z.object({}).optional(),
  response: resultSchema(z.null(), z.never())
})
