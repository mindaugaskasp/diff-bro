import type { Entry } from '../../Domain/Library/Entry'

// The user's library as it sits on disk, and how its entries are opened.
export interface Library {
  snippetsText(): string | null
  vaultText(): string | null
  // The text of an entry, or null when it does not open under this key and its
  // own metadata: an entry edited on disk does not open.
  openedText(key: Uint8Array, entry: Entry, aad: string): string | null
  snippetAad(entry: Entry): string
  diffAad(entry: Entry): string
}
