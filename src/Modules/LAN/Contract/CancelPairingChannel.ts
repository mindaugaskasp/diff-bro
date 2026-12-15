import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

export const cancelPairingChannel = defineChannel({
  name: 'lan:cancel',
  method: 'cancelPairing',
  request: z.object({ id: z.string() }),
  response: resultSchema(z.null(), z.literal('no-request'))
})
