import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// The window names a store, never a path.
export const revealStoreChannel = defineChannel({
  name: 'store:reveal',
  method: 'revealStore',
  request: z.object({ name: z.unknown().optional() }),
  response: resultSchema(z.null(), z.literal('unknown-store'))
})
