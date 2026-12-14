import type { StoreDefinition } from 'pinia'
import type { ClaudeClient } from '../Contract/ClaudeClient'
import type { Grant, Scope } from '../Domain/Grant/Grant'
import type { ProposedSides } from '../Domain/Proposal/proposedSides'
import type { ProposedSnippet } from '../Domain/Proposal/proposedSnippet'

type Told<TMethod extends keyof ClaudeClient> = Extract<
  Awaited<ReturnType<ClaudeClient[TMethod]>>,
  { ok: true }
>['value']

export type Connection = Told<'claudeConnection'>
type Apps = Told<'claudeApps'>
export type AppState = Apps['code']
type Logged = Told<'claudeActivity'>[number]
export type Waiting = Told<'inboxList'>[number]
export type Opened = NonNullable<Told<'inboxRead'>>
export type Target = Parameters<ClaudeClient['connectClaudeApp']>[0]['target']

// A proposal opened for review: the draft as the editor takes it.
interface DraftSnippet extends Omit<ProposedSnippet, 'language' | 'tags'> {
  readonly language: string
  readonly tags: string[]
}

// The app's own library and tabs. Accept goes through them, so a proposal
// lands exactly as if the user had made it.
export interface Desk {
  // Each answers the saved id, or null when the library could not keep it.
  keepSnippet(snippet: ProposedSnippet): Promise<string | null>
  keepComparison(name: string, sides: ProposedSides): Promise<string | null>
  forgetSnippet(savedId: string): void
  forgetComparison(savedId: string): void
  // Each answers the tab it opened, or null when none could be.
  openSnippetDraft(draft: DraftSnippet, title: string): string | null
  openComparison(sides: ProposedSides, title: string): string | null
}

export interface ClaudeStorePorts {
  readonly client: ClaudeClient
  readonly desk: Desk
  // Main saying the inbox changed.
  readonly onInboxChanged: (listener: () => Promise<void>) => void
}

// A proposal that was accepted or discarded, until that can no longer be undone.
export interface Settled {
  readonly id: string
  readonly name: string
  readonly kind?: string
  readonly savedId?: string
}

export type Verb = 'accepted' | 'discarded'

interface Undoable {
  readonly verb: Verb
  // How many proposals it covers, and the name of the first.
  readonly count: number
  readonly name: string
  readonly proposals: readonly Settled[]
}

export interface ClaudeState {
  connection: Connection | null
  isConfirming: boolean
  error: string | null
  activity: Logged[]
  inbox: Waiting[]
  // Acted on but still undoable: off the screen, not yet out of the inbox.
  hiddenIds: string[]
  selectedIds: string[]
  undoable: Undoable | null
  // Tab id → the proposal it is reviewing.
  reviewing: Record<string, string>
  apps: Apps | null
  connectingTarget: Target | ''
  connectOutcome: { target: Target; outcome: string } | null
  isWatching: boolean
}

export interface ConnectionActions {
  loadConnection: () => Promise<void>
  requestEnable: () => void
  cancelEnable: () => void
  confirmEnable: () => Promise<void>
  disable: () => Promise<void>
  setScope: (scope: string, isOn: unknown) => Promise<void>
  saveGrant: (grant: Grant) => Promise<void>
  isEnabled: () => boolean
  scopes: () => Readonly<Record<Scope, boolean>>
  loadApps: () => Promise<void>
  connectApp: (target: Target) => Promise<void>
  loadActivity: () => Promise<void>
  clearActivity: () => Promise<void>
}

export interface InboxActions {
  loadInbox: () => Promise<void>
  readProposal: (id: string) => Promise<Opened | null>
  open: (id: string) => Promise<void>
  stopReviewing: (tabId: string) => void
  pendingProposals: () => Waiting[]
  snippetProposals: () => Waiting[]
  diffProposals: () => Waiting[]
  toggleSelected: (id: string) => void
  clearSelected: () => void
}

export interface SettleActions {
  keepProposal: (id: string) => Promise<Settled | null>
  accept: (id: string) => Promise<void>
  // The tab under review saved the reader's own version; this files the proposal away.
  settleAccepted: (id: string, savedId: string) => void
  discard: (id: string) => void
  acceptSelected: () => Promise<void>
  discardSelected: () => void
  discardAll: (kind: string) => void
  discardMany: (waiting: readonly Waiting[]) => void
  settle: (proposals: readonly [Settled, ...Settled[]], verb: Verb) => void
  finalize: () => Promise<void>
  undo: () => void
}

type ClaudeActions = ConnectionActions & InboxActions & SettleActions
export type Self = ClaudeState & ClaudeActions

type NoGetters = Record<string, never>

export type ClaudeStoreDefinition = StoreDefinition<'claude', ClaudeState, NoGetters, ClaudeActions>
export type ClaudeStore = ReturnType<ClaudeStoreDefinition>
