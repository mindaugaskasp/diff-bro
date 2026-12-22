import type { ProposedSnippet } from '../Domain/Proposal/proposedSnippet'

// A proposal opened for review: the draft as the editor takes it.
export interface DraftSnippet extends Omit<ProposedSnippet, 'language' | 'tags'> {
  readonly language: string
  readonly tags: string[]
}
