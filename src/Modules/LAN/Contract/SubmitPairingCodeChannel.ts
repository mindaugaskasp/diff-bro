import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

export const submitPairingCodeChannel = defineChannel({
  name: 'lan:submitCode',
  method: 'submitPairingCode',
  request: z.object({ id: z.string(), code: z.string() }),
  response: resultSchema(z.object({ isMatched: z.boolean() }), z.literal('no-request'))
})
