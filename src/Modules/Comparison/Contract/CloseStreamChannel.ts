import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

export const closeStreamChannel = defineChannel({
  name: 'stream:close',
  method: 'closeStream',
  request: z.object({ token: z.unknown().optional() }),
  response: resultSchema(z.null(), z.string())
})
