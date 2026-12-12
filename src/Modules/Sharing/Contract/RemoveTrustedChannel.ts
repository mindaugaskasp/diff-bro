import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

export const removeTrustedChannel = defineChannel({
  name: 'share:removeTrusted',
  method: 'removeTrusted',
  request: z.object({ fingerprint: z.unknown().optional() }),
  response: resultSchema(z.null(), z.literal('unknown-recipient'))
})
