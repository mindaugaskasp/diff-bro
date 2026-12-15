import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

export const copyKeyChannel = defineChannel({
  name: 'share:copyPublicKey',
  method: 'copyKey',
  request: z.object({ label: z.unknown().optional() }),
  response: resultSchema(z.object({ fingerprint: z.string() }), z.string())
})
