import type { SnippetEntry } from '../../../../src/Modules/Snippets/Domain/Library/SnippetEntry'
import type { SavedDiff } from '../../../../src/Modules/Vault/Domain/SavedDiff'

// A saved diff as the sidebar lists it; its box is never opened here.
export function listedDiff(id: string, changes: Partial<SavedDiff> = {}): SavedDiff {
  return {
    id,
    name: `diff ${id}`,
    createdAt: 0,
    expiresAt: null,
    from: null,
    order: 0,
    format: null,
    favorite: false,
    tags: [],
    sharedTo: [],
    iv: '',
    data: '',
    ...changes
  }
}

// A snippet as the sidebar lists it; its box is never opened here.
export function listedSnippet(id: string, changes: Partial<SnippetEntry> = {}): SnippetEntry {
  return { id, name: `snippet ${id}`, secret: false, tags: [], history: [], ...changes }
}
