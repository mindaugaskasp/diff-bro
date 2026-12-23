import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { MAX_REQUEST_TEXT_CHARS } from '../../../Shared/Kernel/maxRequestTextChars'
import { z } from '../../../Shared/Kernel/z'
import { BoxSchema } from './BoxSchema'

// An entry is bound to its ids and dates: a line, never a document.
const MAX_BOUND_CHARS = 64 * 1024

export const sealTextChannel = defineChannel({
  name: 'vault:encrypt',
  method: 'sealText',
  request: z.object({
    plaintext: z.string().max(MAX_REQUEST_TEXT_CHARS),
    aad: z.string().max(MAX_BOUND_CHARS)
  }),
  response: resultSchema(BoxSchema, z.literal('vault-key-unavailable'))
})
