import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// Anything but a literal true is a decline.
export const confirmPairingChannel = defineChannel({
  name: 'lan:confirm',
  method: 'confirmPairing',
  request: z.object({ id: z.string(), isAccepted: z.unknown() }),
  response: resultSchema(z.null(), z.literal('no-request'))
})
