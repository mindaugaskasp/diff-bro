import type { StoreDefinition } from 'pinia'
import type { Persistence } from '../../../Shared/Ports/Persistence'
import type { MailClient } from '../Contract/MailClient'

interface Recipient {
  readonly fingerprint?: string | undefined
  readonly label: string
  readonly email: string | null
}

export interface Composing {
  // The decrypted diff to seal.
  readonly entry: Readonly<Record<string, unknown>>
  readonly recipientFps: readonly string[]
  // Shown only: main resolves the real addresses from the trust store, so a
  // stale one here can never be used.
  readonly to: readonly Recipient[]
  // Runs only once a file was written, and answers whether the caller's own
  // copy was saved. It is how a draft saves its twin without this module
  // knowing who owns the vault.
  readonly onSealed?: (() => unknown) | undefined
}

export interface EmailPorts {
  readonly persistence: Persistence
  readonly showNotice: (text: string) => void
  readonly mailHandoff: MailClient['mailHandoff']
}

export interface Draft {
  recipientFps: string[]
  to: Recipient[]
}

export interface EmailState {
  // A template: {name} is filled by main. It is never translated.
  subjectTemplate: string
  noteTemplate: string
  shouldRevealAfterCreate: boolean
  // What the compose dialog draws while it is open.
  draft: Draft | null
  isSending: boolean
}

export interface EmailActions {
  setSubjectTemplate: (template: unknown) => void
  setNoteTemplate: (template: unknown) => void
  setRevealAfterCreate: (preference: unknown) => void
  resetTemplates: () => void
  compose: (composing: Composing) => 'opened' | 'refused'
  cancel: () => void
  send: (note: string) => Promise<void>
}

export type Answer = Awaited<ReturnType<MailClient['mailHandoff']>>
export type NoGetters = Record<string, never>

export type EmailStoreDefinition = StoreDefinition<'email', EmailState, NoGetters, EmailActions>
export type EmailStore = ReturnType<EmailStoreDefinition>
