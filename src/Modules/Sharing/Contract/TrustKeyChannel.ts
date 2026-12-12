import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// The fingerprint is recomputed in main from the key material.
export const trustKeyChannel = defineChannel({
  name: 'share:addTrustedKeyNamed',
  method: 'trustKey',
  request: z.object({ key: z.unknown().optional(), label: z.unknown().optional() }),
  response: resultSchema(
    z.object({ label: z.string(), fingerprint: z.string(), vouchedBy: z.string().nullable() }),
    z.string()
  )
})
