import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// Names, fingerprints and addresses: never key material.
export const trustedKeysChannel = defineChannel({
  name: 'share:listTrusted',
  method: 'trustedKeys',
  request: z.object({}),
  response: resultSchema(
    z.array(z.object({ fingerprint: z.string(), label: z.string(), email: z.string().nullable() })),
    z.never()
  )
})
