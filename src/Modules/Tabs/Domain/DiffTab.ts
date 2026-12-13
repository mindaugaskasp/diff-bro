import type { SnippetDraft } from './SnippetDraft'
import type { TabSnapshot } from './TabSnapshot'

// One open tab: an id, a name, and the comparison that is its document.
export interface DiffTab {
  id: string
  // From the comparison, and kept in step with it.
  title: string
  // A name the reader typed; it is shown over the title.
  customTitle?: string
  // The saved comparison it is of.
  entryId?: string | null | undefined
  snapshot: TabSnapshot
  // The comparison is in the vault already.
  ['diffSaved']: boolean
  // One of git's throwaway copies, taken over when tabs run out.
  ['transient']?: boolean
  // Opened by the system's Open with: the next file handed over joins it.
  ['openWith']?: boolean
  // The tour's sample pair: never kept, never asked about.
  ['sample']?: boolean
  // Asked for with nothing in it, so it is drawn though it is blank.
  ['untitled']?: boolean
  kind?: 'snippet'
  ['dirty']?: boolean
  snippet?: { id: string | null; initial: SnippetDraft | null }
  // Tags offered when it is saved: who sent a received comparison.
  suggestedTags?: readonly string[]
  scrollTop?: number
}

// What is read of a tab that may be half made, or none.
export type TabLike = Partial<DiffTab> | null | undefined
