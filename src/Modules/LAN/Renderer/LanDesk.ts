import type { ReceivedDraft } from './ReceivedDraft'

// The app around the store: its notices and its tabs.
export interface LanDesk {
  showNotice(text: string): void
  // Each answers the tab it opened, or null when none could be.
  openSnippetDraft(draft: ReceivedDraft, title: string): string | null
  openComparison(opening: {
    snapshot: object
    title: string
    suggestedTags: string[]
  }): string | null
}
