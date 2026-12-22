import { isProposalId } from '../Domain/isProposalId'
import type { Proposal } from '../Domain/Proposal'
import { proposalSummary } from '../Domain/proposalSummary'
import { ProposalInboxGateway } from './ProposalInboxGateway'
import type { Draft } from './Draft'

export interface ProposalInbox {
  // The id it was kept under, or null when the inbox is full.
  readonly keep: (key: Uint8Array, draft: Draft) => string | null
  readonly proposals: (key: Uint8Array, now: number) => Proposal[]
  readonly proposalAt: (key: Uint8Array, id: unknown, now: number) => Proposal | null
  // Whether the id was one a proposal can have; the file is gone either way.
  readonly isDiscarded: (id: unknown) => boolean
  readonly summaryOf: (proposal: Proposal) => object
}

// The inbox in a folder, as the Claude connection uses it from either process.
export function proposalInbox(folder: () => string): ProposalInbox {
  const gateway = new ProposalInboxGateway(folder)
  return {
    keep: (key, draft): string | null => {
      const kept = gateway.keep(key, draft)
      return 'id' in kept ? kept.id : null
    },
    proposals: (key, now) => gateway.proposals(key, now),
    proposalAt: (key, id, now) => gateway.proposalAt(key, id, now),
    isDiscarded: (id): boolean => {
      gateway.discard(id)
      return isProposalId(id)
    },
    summaryOf: proposalSummary
  }
}
