import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// The old key is retired to open with, never deleted.
export const rotateKeyChannel = defineChannel({
  name: 'share:rotate',
  method: 'rotateKey',
  request: z.object({}),
  response: resultSchema(z.object({ fingerprint: z.string(), retired: z.number() }), z.string())
})
