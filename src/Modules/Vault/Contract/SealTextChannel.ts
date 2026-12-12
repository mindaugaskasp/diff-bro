import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { BoxSchema } from './BoxSchema'

export const sealTextChannel = defineChannel({
  name: 'vault:encrypt',
  method: 'sealText',
  request: z.object({ plaintext: z.string(), aad: z.string() }),
  response: resultSchema(BoxSchema, z.literal('vault-key-unavailable'))
})
