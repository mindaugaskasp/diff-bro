import { PROPOSAL_FILE } from './proposalFile'

export function isProposalId(id: unknown): id is string {
  return typeof id === 'string' && PROPOSAL_FILE.test(`${id}.json`)
}
