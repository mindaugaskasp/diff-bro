import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { TEXT_LIMITS } from './textLimits'

const KeyTextSchema = z.string().max(TEXT_LIMITS.keyMaterial)

// The key here is what its user typed for this one operation, as a passphrase
// is. It is not key material the app manages (hard rule 4).
export const decryptTextRawChannel = defineChannel({
  name: 'crypto:decryptTextRaw',
  method: 'decryptTextRaw',
  request: z.object({
    ciphertext: z.string().max(TEXT_LIMITS.blob),
    key: KeyTextSchema,
    iv: KeyTextSchema
  }),
  response: resultSchema(
    z.object({ plaintext: z.string() }),
    z.enum(['bad-key', 'bad-iv', 'bad-ciphertext', 'decrypt-failed'])
  )
})
