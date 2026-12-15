import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// Null while the identity cannot be loaded.
export const ownFingerprintChannel = defineChannel({
  name: 'share:myFingerprint',
  method: 'ownFingerprint',
  request: z.object({}),
  response: resultSchema(z.string().nullable(), z.never())
})
