import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { ProposalSummarySchema } from './ProposalSummarySchema'

const OpenedSchema = ProposalSummarySchema.extend({ body: z.record(z.string(), z.unknown()) })

// One proposal by its id, with its body; null for an id that is not one.
export const inboxReadChannel = defineChannel({
  name: 'inbox:read',
  method: 'inboxRead',
  request: z.object({ id: z.string() }),
  response: resultSchema(OpenedSchema.nullable(), z.never())
})
