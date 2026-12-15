import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// An empty address clears the one kept.
export const trustedEmailChannel = defineChannel({
  name: 'share:setTrustedEmail',
  method: 'keepTrustedEmail',
  request: z.object({ fingerprint: z.unknown().optional(), email: z.unknown().optional() }),
  response: resultSchema(
    z.object({ fingerprint: z.string(), email: z.string().nullable() }),
    z.string()
  )
})
