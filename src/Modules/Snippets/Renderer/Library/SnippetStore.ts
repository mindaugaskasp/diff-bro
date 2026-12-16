import type { StoreDefinition } from 'pinia'
import type { Result } from '../../../../Shared/Kernel/Result'
import type { Persistence } from '../../../../Shared/Ports/Persistence'
import type { SnippetsClient } from '../../Contract/SnippetsClient'
import type { SnippetBundle } from '../../Domain/SnippetFile/SnippetBundle'
import type { SnippetEntry } from '../../Domain/Library/SnippetEntry'
import type { TagRegistry } from '../../Domain/Tag/TagRegistry'
import type { Cipher, SnippetDesk } from './SnippetDesk'

// A snippet as it is typed, before it is sealed.
export interface NewSnippet {
  readonly name?: string | null | undefined
  readonly content: string
  readonly language?: string | undefined
  readonly tags?: readonly string[] | undefined
  // Colours picked for tags the registry does not know yet.
  readonly tagColors?: Readonly<Record<string, string>> | undefined
  readonly isSecret?: boolean | undefined
  // The new-row highlight means "a person made this", so seeding, importing
  // and restoring pass false.
  readonly shouldMark?: boolean | undefined
}

export interface SnippetEdit extends Omit<NewSnippet, 'shouldMark'> {
  // The superseded box goes into the history.
  readonly isContentChanged?: boolean | undefined
}

// The editor's subject: a saved snippet by its id, or a new one prefilled.
interface Editing {
  readonly id: string | null
  readonly initialName?: string
  readonly initialContent?: string
  readonly initialLanguage?: string
  readonly initialTags?: string[]
}

// A copy waiting on its blanks.
interface PendingFill {
  // None for a draft with no name yet: the dialog falls back to its own.
  readonly name?: string | undefined
  readonly content: string
  readonly snippetId?: string | null
}

interface PendingDelete {
  readonly type: 'snippet' | 'tag'
  readonly id: string
  readonly name: string
}

export interface TagRow {
  readonly name: string
  readonly color: string
  readonly rank: number
  readonly count: number
}

// What a snippet file restored, and who signed it: a trusted key's
// fingerprint, or null for a stranger.
interface ImportedFile {
  readonly bundle: unknown
  readonly signer: string | null
  readonly signerNote: string
}

// Why an import restored nothing, and what to show for it.
export interface ImportRefusal {
  readonly code: string
  readonly message: string
}

export interface SnippetState {
  tags: TagRegistry
  entries: SnippetEntry[]
  // Everything, or one tag ('' is the untagged); null while the export
  // passphrase dialog is closed.
  pendingExport: { readonly ['all']?: boolean; readonly tag?: string } | null
  isImportPending: boolean
  editingSnippet: Editing | null
  // While the fill-in dialog is open on a copy.
  pendingFill: PendingFill | null
  pendingDelete: PendingDelete | null
  // Said, and never a reason to drop snippets: they cannot be fetched again.
  keyError: string | null
}

export interface ReaderActions {
  // A library with no diagram should not warm the diagram renderer at idle.
  hasDiagrams: () => boolean
  favorites: () => SnippetEntry[]
  // Everything that is not starred.
  others: () => SnippetEntry[]
  // The tags in use, most recently used first.
  tagList: () => TagRow[]
  // How many snippets carry no tag.
  defaultCount: () => number
  colorOf: (name: string) => string | null
  // What a tag holds, so a confirmation can say it before anything goes.
  taggedCount: (name: string) => { snippets: number; diffs: number }
}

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

export interface TagActions {
  // Registers missing tags and touches known ones; answers the cleaned,
  // capped names.
  registerTags: (names: readonly unknown[] | null, colors?: object) => string[]
  touchTag: (name: string) => void
  recolorTag: (name: string, color: string) => void
  renameTag: (from: string, into: string) => void
  // By default the records live on and only lose the label.
  deleteTag: (name: string, shouldDeleteEntries?: boolean) => void
}

export interface DeskActions {
  persist: () => void
  // The quick look-up window has a store of its own and reads again on each
  // summon.
  reload: () => void
  openFromLauncher: (id: string) => void
  startNewSnippetFrom: (content: string, language: string) => void
  // Opens the export passphrase dialog on everything, or on one tag.
  askExport: (pending: NonNullable<SnippetState['pendingExport']>) => void
  askFill: (pending: PendingFill) => void
  closeFill: () => void
  requestDelete: (...asked: [type: PendingDelete['type'], id: string, name: string]) => void
  confirmDelete: (shouldDeleteEntries?: boolean) => void
  cancelDelete: () => void
}

export interface FileActions {
  // Refused when the key cannot be had, so the caller tries again next launch.
  seedExamples: () => Promise<Result<null, string>>
  // How many snippets a picked text file became.
  importFromFile: () => Promise<Result<number, string>>
  fullBundle: () => Promise<SnippetBundle>
  // Appends, and keeps the colours of tags already known.
  restoreBundle: (bundle: unknown) => Promise<void>
  exportAll: (passphrase: string) => Promise<Result<{ path: string }, string>>
  // '' or null is the untagged.
  exportTag: (name: string | null, passphrase: string) => Promise<Result<{ path: string }, string>>
  importSnippets: (passphrase: string) => Promise<Result<ImportedFile, ImportRefusal>>
}

type SnippetActions = ReaderActions & EntryActions & TagActions & DeskActions & FileActions

export interface SnippetStorePorts {
  readonly client: SnippetsClient
  readonly cipher: Cipher
  readonly persistence: Persistence
  readonly desk: SnippetDesk
}

type NoGetters = Record<string, never>

export type SnippetSelf = SnippetState & SnippetActions
export type SnippetStoreDefinition = StoreDefinition<
  'snippets',
  SnippetState,
  NoGetters,
  SnippetActions
>
export type SnippetStore = ReturnType<SnippetStoreDefinition>
