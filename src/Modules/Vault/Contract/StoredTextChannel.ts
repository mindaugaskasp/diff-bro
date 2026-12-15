import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// Answered while the window waits, so its stores can read during setup.
export const storedTextChannel = defineChannel({
  name: 'store:load',
  method: 'storedText',
  request: z.object({ name: z.unknown().optional() }),
  response: resultSchema(z.string().nullable(), z.never())
})
