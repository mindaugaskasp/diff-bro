import type { ProposedSides } from '../Domain/Proposal/proposedSides'
import type { ProposedSnippet } from '../Domain/Proposal/proposedSnippet'
import type { DraftSnippet } from './DraftSnippet'

// The app's own library and tabs. Accept goes through them, so a proposal
// lands exactly as if the user had made it.
export interface Desk {
  // Each answers the saved id, or null when the library could not keep it.
  keepSnippet(snippet: ProposedSnippet): Promise<string | null>
  keepComparison(name: string, sides: ProposedSides): Promise<string | null>
  forgetSnippet(savedId: string): void
  forgetComparison(savedId: string): void
  // Each answers the tab it opened, or null when none could be.
  openSnippetDraft(draft: DraftSnippet, title: string): string | null
  openComparison(sides: ProposedSides, title: string): string | null
}
