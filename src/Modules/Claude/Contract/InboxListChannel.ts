import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { ProposalSummarySchema } from './ProposalSummarySchema'

// What waits for the user, by its name and note. A body never travels in a list.
export const inboxListChannel = defineChannel({
  name: 'inbox:list',
  method: 'inboxList',
  request: z.object({}),
  response: resultSchema(z.array(ProposalSummarySchema), z.never())
})
