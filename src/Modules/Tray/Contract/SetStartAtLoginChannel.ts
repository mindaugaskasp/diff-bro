import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// Only a true turns it on; anything else the renderer sends turns it off.
// Main passes its own executable, never one named here.
export const setStartAtLoginChannel = defineChannel({
  name: 'app:setStartAtLogin',
  method: 'setStartAtLogin',
  request: z.unknown(),
  response: resultSchema(z.boolean(), z.literal('unsupported'))
})
