import type { StoreDefinition } from 'pinia'
import type { DIFF_GROUPS } from '../Domain/diffGroups'
import type { SavedDiff } from '../Domain/SavedDiff'
import type { Arrival } from './Arrival'
import type { Fields } from './Fields'
import type { Draft } from './Draft'

export type Group = (typeof DIFF_GROUPS)[number]

interface Revision {
  readonly name: string
  readonly ttlHours: number | null
  readonly payload: unknown
  readonly tags?: readonly string[] | undefined
}

// An arrival as it is kept: every way in names its tags, if only as none.
export type Kept = Arrival & { readonly tags: readonly unknown[] }

export interface VaultState {
  entries: SavedDiff[]
  now: number
  pendingDelete: { id: string; name: string } | null
  pendingRetag: { id: string; name: string; tags: string[] } | null
  // The key could not be had: every diff is held, never purged. It may return.
  keyError: string | null
}

export interface GroupActions {
  // What has not expired, starred first.
  activeDiffs: () => SavedDiff[]
  receivedDiffs: () => SavedDiff[]
  favoritesOwn: () => SavedDiff[]
  ownActive: () => SavedDiff[]
  importedFavorites: () => SavedDiff[]
  importedOthers: () => SavedDiff[]
  // Every diff sealed for a key, the most recent first.
  sharedWith: (fingerprint: string) => { id: string; name: string; at: number }[]
  persist: () => void
  reload: () => void
  tick: () => void
}

export interface SealActions {
  // The new diff's id, or null when the key cannot be had.
  save: (
    ...given: [name: string, ttlHours: number | null, payload: unknown, tags?: readonly string[]]
  ) => Promise<string | null>
  update: (id: string, revision: Revision) => Promise<string | null>
  receive: (arrival: Arrival) => Promise<string | null>
  keep: (arrival: Kept) => Promise<string | null>
  // The diff's content, or null when it cannot be had.
  load: (id: string) => Promise<Fields | null>
  // Says why the key could not be had, and answers nothing.
  noteKeyFailure: (failure: string) => null
}

export interface EditActions {
  // The id of the row that moved, or null.
  reorder: (group: string, fromIndex: number, toIndex: number) => string | null
  setTags: (id: string, tags: readonly unknown[], colors?: object) => void
  rename: (id: string, name: unknown) => void
  remove: (id: string) => void
  toggleFavorite: (id: string) => void
  requestRetag: (id: string) => void
  cancelRetag: () => void
  requestDelete: (id: string, name: string) => void
  confirmDelete: () => void
  cancelDelete: () => void
}

export interface ShareActions {
  // Null when the diff cannot be read.
  entryForShare: (id: string) => Promise<Fields | null>
  draftEntry: (draft: Draft) => Fields
  share: (id: string, fingerprints: readonly string[]) => Promise<Fields>
  shareDraft: (draft: Draft, fingerprints: readonly string[]) => Promise<Fields>
  // The local twin's id, or null when it could not be saved.
  saveShareTwin: (draft: Draft, fingerprints: readonly string[]) => Promise<string | null>
  importShared: () => Promise<Fields>
  importSharedFromPath: (path: string) => Promise<Fields>
  recordShare: (id: string, fingerprints: unknown) => void
}

export interface BundleActions {
  fullBundle: () => Promise<{ diffs: { name: string; payload: Fields; tags: string[] }[] }>
  restoreBundle: (bundle: unknown) => Promise<void>
}

type VaultActions = GroupActions & SealActions & EditActions & ShareActions & BundleActions
export type Self = VaultState & VaultActions

type NoGetters = Record<string, never>

export type VaultStoreDefinition = StoreDefinition<'vault', VaultState, NoGetters, VaultActions>
export type VaultStore = ReturnType<VaultStoreDefinition>
