// The one file that knows where the proposal inbox lives: files sealed under
// the vault key, written by one process and deleted by another. The suite
// beside it is frozen through the conversion; only these bindings move.
import * as legacy from '../../../src/main/inboxStore.js'

type Fields = Readonly<Record<string, unknown>>

function ask(subject: unknown, ...given: readonly unknown[]): unknown {
  return (subject as (...passed: readonly unknown[]) => unknown)(...given)
}

export const MAX_PENDING: number = legacy.MAX_PENDING
export const PROPOSAL_TTL_MS: number = legacy.PROPOSAL_TTL_MS
export const PROPOSAL_KINDS: readonly string[] = legacy.PROPOSAL_KINDS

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
  const kept = ask(legacy.writeProposal, folder, key, draft) as { id?: string; error?: string }
  return kept.id === undefined ? { refusal: String(kept.error) } : { id: kept.id }
}

// Oldest first. What expired or does not open is deleted on the way.
export function proposalsIn(folder: string, key: Uint8Array, now: number): Proposal[] {
  return ask(legacy.listProposals, folder, key, now) as Proposal[]
}

export function proposalAt(
  ...[folder, key, id, now]: [string, Uint8Array, unknown, number]
): Proposal | null {
  return ask(legacy.readProposal, folder, key, id, now) as Proposal | null
}

// Whether the id was one a proposal can have; the file is gone either way.
export function isDiscarded(folder: string, id: unknown): boolean {
  return ask(legacy.discardProposal, folder, id) as boolean
}

// What a list shows of a proposal: never its content.
export function summaryOf(proposal: Proposal): Fields {
  return ask(legacy.proposalSummary, proposal) as Fields
}
