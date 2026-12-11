import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { TEXT_LIMITS } from './textLimits'

// A wrong passphrase, a damaged blob and a blob that is not ours are told apart
// no further than this.
export const decryptTextChannel = defineChannel({
  name: 'crypto:decryptText',
  method: 'decryptText',
  request: z.object({
    blob: z.string().max(TEXT_LIMITS.blob),
    passphrase: z.string().max(TEXT_LIMITS.passphrase)
  }),
  response: resultSchema(
    z.object({ plaintext: z.string() }),
    z.enum(['invalid-blob', 'wrong-passphrase'])
  )
})
