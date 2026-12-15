import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

export const stopSharingWithChannel = defineChannel({
  name: 'lan:stopSharing',
  method: 'stopSharingWith',
  request: z.object({ fingerprint: z.string() }),
  response: resultSchema(z.object({ name: z.string() }), z.literal('unknown-recipient'))
})
