import type { NewSnippet } from './NewSnippet'
import type { SnippetEdit } from './SnippetEdit'

export interface EntryActions {
  // The new snippet's id, or null when the key cannot be had.
  create: (draft: NewSnippet) => Promise<string | null>
  // An edit re-keys only to bind a changed secret flag.
  update: (id: string | null, change: SnippetEdit) => Promise<void>
  // The content, or null when it cannot be had. One that does not open
  // under a key that works is dropped; a key that cannot be had drops none.
  load: (id: string | null) => Promise<string | null>
  // A tampered version answers null and keeps the entry.
  loadVersion: (id: string | null, index: number) => Promise<string | null>
  remove: (id: string) => void
  toggleFavorite: (id: string | null) => void
  // The id of the row that moved.
  reorder: (group: string, fromIndex: number, toIndex: number) => string | null
  setSnippetColor: (id: string | null, color: string | null) => void
  // Seals the content and every version again, under a binding that holds the flag.
  setSnippetSecret: (id: string | null, isSecret: boolean) => Promise<void>
}
