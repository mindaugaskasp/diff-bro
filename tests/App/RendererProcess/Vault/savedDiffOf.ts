import type { SavedDiff } from '../../../../src/Modules/Vault/Domain/SavedDiff'

// A saved diff as the vault store lists it; the sealed body is never opened here.
export function savedDiffOf(id: string, changes: Partial<SavedDiff> = {}): SavedDiff {
  return {
    id,
    name: id,
    createdAt: Date.now(),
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
