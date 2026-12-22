import type { SnippetDraft } from '../../Domain/Tab/SnippetDraft'
import type { TabSnapshot } from '../../Domain/Tab/TabSnapshot'
import type { OpenOptions } from './OpenOptions'
import type { SnippetMeta } from './SnippetMeta'

export interface OpenActions {
  // The id of the tab the comparison landed in; null where none could
  // be had.
  open: (snapshot?: TabSnapshot, options?: OpenOptions) => string | null
  newTab: (asked?: {
    readonly ['paste']?: boolean
    readonly ['transient']?: boolean
  }) => string | null
  newUntitledTab: () => string | null
  showStart: () => void
  openSnippet: (editing: SnippetDraft, name?: string) => string | null
  setSnippetMeta: (id: string, meta: SnippetMeta) => void
}
