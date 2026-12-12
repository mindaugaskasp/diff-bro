import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

export const exportKeyChannel = defineChannel({
  name: 'share:exportPublicKey',
  method: 'exportKey',
  request: z.object({ label: z.unknown().optional() }),
  response: resultSchema(z.object({ path: z.string(), fingerprint: z.string() }), z.string())
})
