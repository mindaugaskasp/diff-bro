import type { Result } from '../../../Shared/Kernel/Result'
import type { CopyText } from '../../../Shared/Ports/CopyText'
import type { Recipient } from './Recipient'

type Fields = Readonly<Record<string, unknown>>

// What sealing a file came to.
export type SealOutcome =
  | {
      readonly kind: 'written'
      readonly to: string
      readonly path: string
      readonly hasLocalCopy: boolean
    }
  | { readonly kind: 'refused'; readonly code: string }
  | { readonly kind: 'closed' }

// What taking in a sealed file came to.
export type ArrivalOutcome =
  | {
      readonly kind: 'arrived'
      // Null when the vault could not keep it: its key cannot be had.
      readonly id: string | null
      readonly name: string
      readonly from: string
    }
  | { readonly kind: 'refused'; readonly code: string }
  | { readonly kind: 'closed' }

type KeyEmailOutcome =
  | { readonly kind: 'opened' }
  | { readonly kind: 'closed' }
  | { readonly kind: 'refused'; readonly code: string }

// The saved diffs, which are the Vault module's.
export interface SharingVault {
  draftEntry(draft: Fields): Fields
  // Null when the diff cannot be read.
  entryForShare(id: string): Promise<Fields | null>
  share(id: string | null, fingerprints: readonly string[]): Promise<SealOutcome>
  shareDraft(draft: Fields, fingerprints: readonly string[]): Promise<SealOutcome>
  // The local twin's id, or null when it could not be saved.
  saveShareTwin(draft: Fields, fingerprints: readonly string[]): Promise<string | null>
  recordShare(id: string, fingerprints: readonly string[]): void
  importShared(): Promise<ArrivalOutcome>
  importSharedFrom(path: string): Promise<ArrivalOutcome>
  load(id: string): Promise<Fields | null>
}

interface Composing {
  readonly entry: Fields
  readonly recipientFps: readonly string[]
  // Shown only: main resolves the real addresses from the trust store.
  readonly to: readonly Recipient[]
  // Runs once the file is written; answers whether the sender's copy was kept.
  readonly onSealed: () => Promise<unknown>
}

// The hand-off to the mail app, which is the Mail module's.
export interface SharingMail {
  shouldReveal(): boolean
  compose(composing: Composing): 'opened' | 'refused'
  emailKey(label: unknown, shouldReveal: boolean): Promise<KeyEmailOutcome>
}

interface Sending {
  readonly fps: readonly string[]
  readonly snippet?: Fields
  readonly diff?: unknown
}

// Sending over the local network, which is the LAN module's.
export interface SharingNetwork {
  send(sending: Sending): Promise<Result<{ sent: string[]; failed: { name: string }[] }, string>>
}

// The window around the store: the notice line, the diff on screen, the save
// dialog and the sidebar.
export interface SharingDesk {
  showNotice(text: string): void
  canSave(): boolean
  hasActive(): boolean
  openSaveDialog(): void
  markSaved(): void
  restore(payload: Fields, entryId: string): void
  openKeysPanel(): void
  readonly copyText: CopyText
}
