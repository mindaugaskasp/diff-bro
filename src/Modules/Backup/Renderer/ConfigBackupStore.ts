import type { StoreDefinition } from 'pinia'

// What an archive carries besides the keys main adds to it.
export interface ArchiveParts {
  readonly snippets?: unknown
  readonly vault?: unknown
  readonly settings?: unknown
  readonly session?: unknown
}

export type Written =
  | { readonly kind: 'written'; readonly path: string }
  // The save dialog was dismissed.
  | { readonly kind: 'cancelled' }
  // With why, in words for a terminal, when main said.
  | { readonly kind: 'failed'; readonly reason?: string | undefined }

export type Restored =
  | { readonly kind: 'restored'; readonly parts: ArchiveParts }
  | { readonly kind: 'cancelled' }
  | { readonly kind: 'refused'; readonly code: string }

// Sealing and opening the archive is Sharing's: it adds the identity and the
// trusted keys in main, where they never leave.
interface ArchiveChannels {
  readonly backup: (parts: ArchiveParts, passphrase: string) => Promise<Written>
  readonly backupTo: (parts: ArchiveParts, passphrase: string, target: string) => Promise<Written>
  readonly restore: (passphrase: string) => Promise<Restored>
}

export interface ConfigBackupPorts {
  readonly showNotice: (text: string) => void
  // Collected at each backup, decrypted here and sealed again under the
  // passphrase in main: the vault key never travels, which is what lets the
  // archive open on another machine.
  readonly collect: () => Promise<ArchiveParts>
  readonly apply: (parts: ArchiveParts) => Promise<void>
  readonly archive: ArchiveChannels
}

export interface ConfigBackupState {
  // Which half of the dialog is open.
  mode: 'backup' | 'restore' | null
  // A destination handed over by `diffbro backup <path>`, waiting on a passphrase.
  pendingPath: string | null
}

export interface ConfigBackupActions {
  open: (mode: 'backup' | 'restore') => void
  close: () => void
  run: (passphrase: string) => Promise<void>
  runTo: (target: string, passphrase: string) => Promise<Written>
  restore: (passphrase: string) => Promise<void>
  // What the dialog's form does. 'kept-open' when the passphrase was refused.
  submit: (passphrase: string) => Promise<'done' | 'kept-open'>
}

export type NoGetters = Record<string, never>

export type ConfigBackupStoreDefinition = StoreDefinition<
  'configBackup',
  ConfigBackupState,
  NoGetters,
  ConfigBackupActions
>
export type ConfigBackupStore = ReturnType<ConfigBackupStoreDefinition>
