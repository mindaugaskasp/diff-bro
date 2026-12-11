import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { TEXT_LIMITS } from './textLimits'

export const encryptTextChannel = defineChannel({
  name: 'crypto:encryptText',
  method: 'encryptText',
  request: z.object({
    plaintext: z.string().max(TEXT_LIMITS.text),
    passphrase: z.string().min(1).max(TEXT_LIMITS.passphrase),
    algorithm: z.literal('aes-256-gcm').optional()
  }),
  response: resultSchema(z.object({ blob: z.string() }), z.never())
})
