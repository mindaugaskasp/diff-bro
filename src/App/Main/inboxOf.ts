import type { Inbox, Proposal } from '../../Modules/Claude/index'
import { z } from '../../Shared/Kernel/z'
import { fieldOf } from './fieldOf'
import type { LegacyInbox } from './LegacyClaude'

const FieldsSchema = z.record(z.string(), z.unknown())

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

const ProposalSchema = z.object({
  id: z.string(),
  kind: z.string(),
  createdAt: z.number(),
  expiresAt: z.number(),
  body: FieldsSchema
})

// The legacy inbox, as the Claude module asks for it.
export function inboxOf(legacy: LegacyInbox, directory: () => string): Inbox {
  return {
    propose: (key, proposal): string | null => {
      const id = fieldOf(legacy.writeProposal(directory(), key, proposal), 'id')
      return typeof id === 'string' ? id : null
    },
    proposals: (key, now): Proposal[] =>
      z.array(ProposalSchema).parse(legacy.listProposals(directory(), key, now)),
    proposal: (key, id, now): Proposal | null =>
      ProposalSchema.nullable().parse(legacy.readProposal(directory(), key, id, now)),
    isDiscarded: (id) => legacy.discardProposal(directory(), id),
    summary: (proposal) => SummarySchema.parse(legacy.proposalSummary(proposal))
  }
}
