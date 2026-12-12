import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { BoxSchema } from './BoxSchema'

// Null is an entry that does not open, which the window may purge. An error
// is the key, which it must not: it keeps its entries and says so.
export const openTextChannel = defineChannel({
  name: 'vault:decrypt',
  method: 'openText',
  request: z.object({ box: BoxSchema, aad: z.string() }),
  response: resultSchema(z.string().nullable(), z.literal('vault-key-unavailable'))
})
