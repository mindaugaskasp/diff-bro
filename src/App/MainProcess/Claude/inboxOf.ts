import type { Inbox } from '../../../Modules/Claude/index'
import { proposalInbox } from '../../../Modules/Vault/index'
import { z } from '../../../Shared/Kernel/z'

const SummarySchema = z.object({
  id: z.string(),
  kind: z.string(),
  createdAt: z.number(),
  expiresAt: z.number(),
  name: z.string(),
  note: z.string(),
  language: z.string().nullable(),
  tags: z.array(z.string())
})

// The vault's proposal inbox in a folder, as the Claude module asks for it.
export function inboxOf(directory: () => string): Inbox {
  const inbox = proposalInbox(directory)
  return {
    propose: (key, proposal) => inbox.keep(key, proposal),
    proposals: (key, now) => inbox.proposals(key, now),
    proposal: (key, id, now) => inbox.proposalAt(key, id, now),
    isDiscarded: (id) => inbox.isDiscarded(id),
    summary: (proposal) => SummarySchema.parse(inbox.summaryOf(proposal))
  }
}
