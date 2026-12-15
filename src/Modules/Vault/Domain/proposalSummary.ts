import type { Proposal } from './Proposal'

// What a list shows: the body stays in main until a proposal is opened.
export function proposalSummary({ id, kind, createdAt, expiresAt, body }: Proposal): object {
  const { name, note = '', language = null, tags = [] } = body
  return { id, kind, createdAt, expiresAt, name, note, language, tags }
}
