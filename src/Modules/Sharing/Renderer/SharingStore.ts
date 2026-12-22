import type { StoreDefinition } from 'pinia'
import type { z } from '../../../Shared/Kernel/z'
import type { KeyOfferSchema } from '../Contract/KeyOfferSchema'
import type { SharingClient } from '../Contract/SharingClient'
import type { Recipient } from './Recipient'
import type { SharingDesk, SharingMail, SharingNetwork, SharingVault } from './StorePorts'

export type Fields = Readonly<Record<string, unknown>>

type Offer = z.infer<typeof KeyOfferSchema>

// A key read and offered, waiting for the name it will be trusted under.
export interface PendingKey {
  readonly key: Offer['key']
  readonly fingerprint: string
  readonly label: string
  readonly vouchedBy: string | null
  readonly source?: 'clipboard' | undefined
}

// A send that did not reach everyone, kept so a file can be made instead.
export interface SendFailure {
  readonly names: string[]
  readonly fingerprints: string[]
  readonly isSnippet: boolean
  readonly draft: Fields | null
  readonly entryId: string | null
}

export interface SharingState {
  // The save dialog is open on the way to the recipient picker.
  isSavingToShare: boolean
  entryId: string | null
  draft: Fields | null
  snippet: Fields | null
  pendingKey: PendingKey | null
  pendingRemoval: Recipient | null
  // The key just trusted, so the list can show which it is.
  lastAdded: string | null
  trusted: Recipient[]
  isTrustedOpen: boolean
  isKeyDialogOpen: boolean
  isRotateOpen: boolean
  isSending: boolean
  sendFailure: SendFailure | null
}

export interface SharingStorePorts {
  readonly client: SharingClient
  readonly vault: SharingVault
  readonly mail: SharingMail
  readonly network: SharingNetwork
  readonly desk: SharingDesk
}

export interface ShareActions {
  // Saves the diff on screen first: a sealed file needs a name and an end.
  shareCurrent: () => void
  shareEntry: (id: string) => void
  beginDraft: (draft: Fields) => void
  shareSnippet: (snippet: Fields) => void
  dismiss: () => void
  shareTo: (fingerprints: unknown) => Promise<void>
  emailTo: (fingerprints: unknown, picked?: readonly Recipient[]) => Promise<void>
  sendTo: (fingerprints: readonly unknown[]) => Promise<void>
  createFileAfterFailure: () => Promise<void>
  closeSendFailure: () => void
  importShared: () => Promise<void>
  receiveDroppedDiff: (path: string) => Promise<void>
}

export interface KeyActions {
  exportKey: (label: unknown) => Promise<void>
  copyKey: (label: unknown) => Promise<void>
  emailKey: (label: unknown) => Promise<void>
  receiveDroppedKey: (path: string) => Promise<void>
  // Asked for outright, so a miss is said.
  pasteKey: () => Promise<void>
  // The clipboard first, then the picker, unless told to skip it.
  addKey: (isPeekSkipped?: boolean) => Promise<void>
  confirmKey: (label: string) => Promise<void>
  cancelKey: () => void
  // Says a refusal that is about a key's name; any other is left unsaid.
  noticeKeyName: (refusal: unknown) => void
  noticeBadEmail: () => void
}

export interface TrustActions {
  refreshTrusted: () => Promise<void>
  openKeysPanel: () => void
  renameTrusted: (fingerprint: string, label: string) => Promise<void>
  keepEmail: (fingerprint: string, email: string) => Promise<void>
  copyFingerprint: (fingerprint: string) => Promise<void>
  // Stops trusting the key waiting in the confirm dialog.
  removePending: () => Promise<void>
  // This machine's own key, as it shows it: made on first ask.
  ownKey: () => Promise<{ fingerprint: string; label: string }>
  retiredCount: () => Promise<number>
  // The new key's fingerprint, or null when the key could not be replaced.
  rotateKey: () => Promise<string | null>
  destroyRetired: () => Promise<void>
}

export interface DialogActions {
  openKeyDialog: () => void
  closeKeyDialog: () => void
  openRotate: () => void
  closeRotate: () => void
  openTrusted: () => void
  closeTrusted: () => void
  // Opens the confirm dialog for letting a key go.
  askRemoval: (key: Recipient) => void
  cancelRemoval: () => void
}

type SharingActions = ShareActions & KeyActions & TrustActions & DialogActions
export type Self = SharingState & SharingActions

type NoGetters = Record<string, never>

export type SharingStoreDefinition = StoreDefinition<
  'share',
  SharingState,
  NoGetters,
  SharingActions
>
export type SharingStore = ReturnType<SharingStoreDefinition>
