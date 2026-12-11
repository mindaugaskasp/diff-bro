import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// The window names a proposal, never a file. False for an id that is not a
// proposal's place: nothing else can be removed through here.
export const inboxDiscardChannel = defineChannel({
  name: 'inbox:discard',
  method: 'inboxDiscard',
  request: z.object({ id: z.string() }),
  response: resultSchema(z.boolean(), z.never())
})
