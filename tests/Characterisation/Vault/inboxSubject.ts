// The one file that knows where the proposal inbox lives: files sealed under
// the vault key, written by one process and deleted by another. The suite
// beside it was frozen through the conversion; only these bindings moved.
import { MAX_PENDING as MODULE_MAX_PENDING } from '../../../src/Modules/Vault/Domain/maxPending'
import { PROPOSAL_KINDS as MODULE_KINDS } from '../../../src/Modules/Vault/Domain/proposalKinds'
import { PROPOSAL_TTL_MS as MODULE_TTL_MS } from '../../../src/Modules/Vault/Domain/proposalTtlMs'
import { proposalInbox } from '../../../src/Modules/Vault/Infrastructure/proposalInbox'

type Fields = Readonly<Record<string, unknown>>

export const MAX_PENDING: number = MODULE_MAX_PENDING
export const PROPOSAL_TTL_MS: number = MODULE_TTL_MS
export const PROPOSAL_KINDS: readonly string[] = MODULE_KINDS

export interface Proposal {
  readonly id: string
  readonly kind: string
  readonly createdAt: number
  readonly expiresAt: number
  readonly body: Fields
}

export interface Draft {
  readonly kind: string
  readonly body: Fields
  readonly now: number
}

// The id it was kept under, or why it was not kept.
export function keepProposal(
  folder: string,
  key: Uint8Array,
  draft: Draft
): { id: string } | { refusal: string } {
  const id = proposalInbox(() => folder).keep(key, draft)
  return id === null ? { refusal: 'inbox-full' } : { id }
}

// Oldest first. What expired or does not open is deleted on the way.
export function proposalsIn(folder: string, key: Uint8Array, now: number): Proposal[] {
  return proposalInbox(() => folder).proposals(key, now)
}

export function proposalAt(
  ...[folder, key, id, now]: [string, Uint8Array, unknown, number]
): Proposal | null {
  return proposalInbox(() => folder).proposalAt(key, id, now)
}

// Whether the id was one a proposal can have; the file is gone either way.
export function isDiscarded(folder: string, id: unknown): boolean {
  return proposalInbox(() => folder).isDiscarded(id)
}

// What a list shows of a proposal: never its content.
export function summaryOf(proposal: Proposal): Fields {
  return { ...proposalInbox(() => '').summaryOf(proposal) }
}
