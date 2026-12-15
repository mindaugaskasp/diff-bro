import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

export const renameTrustedChannel = defineChannel({
  name: 'share:renameTrusted',
  method: 'renameTrusted',
  request: z.object({ fingerprint: z.unknown().optional(), label: z.unknown().optional() }),
  response: resultSchema(z.object({ label: z.string(), fingerprint: z.string() }), z.string())
})
