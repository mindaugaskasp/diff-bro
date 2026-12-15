import type { TabSnapshot } from '../Tab/TabSnapshot'

// A comparison's tab as the session file holds it, under the file's own
// names. Its title is worked out again on the way back in, so only a name
// the reader typed is stored.
export interface StoredDiffTab {
  readonly customTitle: string
  readonly entryId: string | null
  readonly ['diffSaved']: boolean
  readonly ['active']: boolean
  readonly snapshot: TabSnapshot
}

// A snippet's tab is its id alone: a draft's text would put a hidden
// snippet's plain text on disk.
export interface StoredSnippetTab {
  readonly kind: 'snippet'
  readonly snippetId: string
  readonly ['active']: boolean
}

export type StoredTab = StoredDiffTab | StoredSnippetTab
