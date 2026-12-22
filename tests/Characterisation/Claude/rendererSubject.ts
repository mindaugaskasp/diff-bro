// The one file that knows where the Claude connection's renderer code lives,
// what the bridge to main looks like, and how a proposal reaches the app's own
// library and tabs. The suite beside it was frozen through the conversion; only
// these bindings moved.
import { createPinia, setActivePinia } from 'pinia'
import { firstClaudeUrl as moduleFirstClaudeUrl } from '../../../src/Modules/Claude/Domain/Link/firstClaudeUrl'
import { isClaudeLink as moduleIsClaudeLink } from '../../../src/Modules/Claude/Domain/Link/isClaudeLink'
import { createClaudeStore } from '../../../src/Modules/Claude/Renderer/createClaudeStore'
import { UNDO_MS as MODULE_UNDO_MS } from '../../../src/Modules/Claude/Renderer/undoMs'
import { SCOPES } from '../../../src/Modules/Claude/Domain/Grant/scopes'
import { useSidebarNavKeys } from '../../../src/Shared/Ui/Keyboard/useSidebarNavKeys'
import type { ClaudeStorePorts } from '../../../src/Modules/Claude/Renderer/ClaudeStorePorts'

type Fields = Readonly<Record<string, unknown>>

function ask(subject: unknown, ...given: readonly unknown[]): unknown {
  return (subject as (...passed: readonly unknown[]) => unknown)(...given)
}

// ── links to claude.ai ───────────────────────────────────────────────────────

export function isClaudeLink(text: string): boolean {
  return moduleIsClaudeLink(text)
}

export function firstClaudeUrl(text: unknown): string | null {
  return moduleFirstClaudeUrl(text)
}

// ── the sidebar's keys ───────────────────────────────────────────────────────

// Presses a key on the sidebar's segmented control; answers the place it
// moved to and whether the key was swallowed.
export function sidebarKey(
  places: readonly string[],
  current: string,
  key: string
): { readonly selected: string | null; readonly isSwallowed: boolean } {
  const pressed = { selected: null as string | null, isSwallowed: false }
  const onKeydown = ask(
    useSidebarNavKeys,
    { ['value']: places },
    { ['value']: current },
    (place: string) => {
      pressed.selected = place
    }
  ) as (event: unknown) => void
  onKeydown({
    key,
    preventDefault: (): void => {
      pressed.isSwallowed = true
    }
  })
  return pressed
}

// ── the app around the store ─────────────────────────────────────────────────

interface Grant {
  readonly isEnabled: boolean
  readonly scopes: Readonly<Record<string, boolean>>
}

export interface Proposal {
  readonly id: string
  readonly kind: 'snippet' | 'comparison'
  readonly name: string
  // What Claude proposed. Main keeps it until the proposal is opened.
  readonly body: Fields
}

interface AppState {
  readonly isAvailable: boolean
  readonly status: string
}

interface Apps {
  readonly code: AppState
  readonly desktop: AppState | null
}

type Connected =
  | { readonly kind: 'connected'; readonly apps: Apps }
  | { readonly kind: 'canceled'; readonly apps: Apps }
  | { readonly kind: 'refused'; readonly reason: string; readonly apps?: Apps }

interface Logged {
  readonly when: number
  readonly tool: string
  readonly touched: string | null
}

// Main, as the suite scripts it.
interface Main {
  connection: Grant
  // Why main refuses the next change of the connection, if it does.
  saveRefusal: string | null
  proposals: Proposal[]
  apps: Apps
  connectAnswer: Connected
  activity: Logged[]
  // Every question asked of main, in order.
  readonly asked: unknown[][]
  // Main saying the inbox changed.
  announceInbox: () => Promise<void>
}

// The app's own library and tabs, as a proposal reaches them.
interface Desk {
  // What the next save or open answers: the saved id or the tab id, or null for a failure.
  savedId: string | null
  tabId: string | null
  readonly keptSnippets: Fields[]
  readonly keptComparisons: Fields[]
  readonly forgotten: string[]
  readonly openedSnippets: Fields[]
  readonly openedComparisons: Fields[]
}

const world: { main: Main; desk: Desk } = { main: newMain(), desk: newDesk() }

function newMain(): Main {
  return {
    connection: { isEnabled: false, scopes: {} },
    saveRefusal: null,
    proposals: [],
    apps: { code: { isAvailable: false, status: 'absent' }, desktop: null },
    connectAnswer: {
      kind: 'canceled',
      apps: { code: { isAvailable: false, status: 'absent' }, desktop: null }
    },
    activity: [],
    asked: [],
    announceInbox: () => Promise.resolve()
  }
}

function newDesk(): Desk {
  return {
    savedId: 'saved-1',
    tabId: 'tab-1',
    keptSnippets: [],
    keptComparisons: [],
    forgotten: [],
    openedSnippets: [],
    openedComparisons: []
  }
}

// The app's own library and tabs, as the store reaches them.
const desk: ClaudeStorePorts['desk'] = {
  keepSnippet: (snippet) => {
    world.desk.keptSnippets.push({ ...snippet })
    return Promise.resolve(world.desk.savedId)
  },
  keepComparison: (name, sides) => {
    world.desk.keptComparisons.push({ name, ...sides })
    return Promise.resolve(world.desk.savedId)
  },
  forgetSnippet: (id): void => {
    world.desk.forgotten.push(`snippet ${id}`)
  },
  forgetComparison: (id): void => {
    world.desk.forgotten.push(`comparison ${id}`)
  },
  openSnippetDraft: (draft, title) => {
    world.desk.openedSnippets.push({ title, ...draft })
    return world.desk.tabId
  },
  openComparison: (sides, title) => {
    world.desk.openedComparisons.push({ title, ...sides })
    return world.desk.tabId
  }
}

function summaryOf({ id, kind, name, body }: Proposal): Fields {
  return {
    id,
    kind,
    name,
    note: body['note'] ?? '',
    language: body['language'] ?? null,
    tags: body['tags'] ?? []
  }
}

const told = (answer: unknown): Promise<never> =>
  Promise.resolve({ ok: true, value: answer } as never)

function connectReply(answer: Connected): unknown {
  if (answer.kind !== 'refused') return { ok: true, value: answer }
  return { ok: false, error: { code: answer.reason, apps: answer.apps } }
}

const main = (): Main => world.main
const NO_SETUP = { cli: '', desktopJson: '' }

// Main as the window reaches it, over the main scripted now.
const client: ClaudeStorePorts['client'] = {
  claudeConnection: () => told({ ...main().connection, hasKeyError: false, setup: NO_SETUP }),
  setClaudeConnection: (grant) => {
    const asked = { isEnabled: grant.isEnabled, scopes: grant.scopes as Record<string, boolean> }
    main().asked.push(['setConnection', asked])
    const refusal = main().saveRefusal
    if (refusal !== null) return Promise.resolve({ ok: false, error: refusal } as never)
    world.main.connection = asked
    return told({ ...asked, hasKeyError: false, setup: NO_SETUP })
  },
  claudeApps: () => told(main().apps),
  connectClaudeApp: ({ target }) => {
    main().asked.push(['connect', target])
    return Promise.resolve(connectReply(main().connectAnswer) as never)
  },
  claudeActivity: () => told(main().activity),
  clearClaudeActivity: () => {
    main().asked.push(['clearActivity'])
    world.main.activity = []
    return told(null)
  },
  inboxList: () => told(main().proposals.map(summaryOf)),
  inboxRead: ({ id }) => {
    main().asked.push(['read', id])
    const found = main().proposals.find((proposal) => proposal.id === id)
    return told(found ? { ...summaryOf(found), body: found.body } : null)
  },
  inboxDiscard: ({ id }) => {
    main().asked.push(['discard', id])
    world.main.proposals = main().proposals.filter((proposal) => proposal.id !== id)
    return told(true)
  }
}

const onInboxChanged: ClaudeStorePorts['onInboxChanged'] = (listener) => {
  main().asked.push(['watchInbox'])
  world.main.announceInbox = listener
}

// ── the store ────────────────────────────────────────────────────────────────

interface Waiting {
  readonly id: string
  readonly kind: string
  readonly name: string
}

interface Undoable {
  readonly verb: string
  // How many proposals it covers, and the name of the first.
  readonly count: number
  readonly name: string
}

interface ClaudeStore {
  readonly loadConnection: () => Promise<void>
  readonly requestEnable: () => void
  readonly cancelEnable: () => void
  readonly confirmEnable: () => Promise<void>
  readonly disable: () => Promise<void>
  readonly setScope: (scope: string, isOn: unknown) => Promise<void>
  readonly isConfirming: () => boolean
  readonly isEnabled: () => boolean
  readonly scopes: () => Readonly<Record<string, boolean>>
  readonly error: () => string | null
  readonly loadApps: () => Promise<void>
  readonly connectApp: (target: string) => Promise<void>
  readonly apps: () => Apps | null
  readonly connectResult: () => { readonly target: string; readonly outcome: string } | null
  readonly loadActivity: () => Promise<void>
  readonly clearActivity: () => Promise<void>
  readonly activity: () => Logged[]
  readonly loadInbox: () => Promise<void>
  readonly pending: () => Waiting[]
  readonly snippetProposals: () => Waiting[]
  readonly diffProposals: () => Waiting[]
  readonly open: (id: string) => Promise<void>
  readonly reviewing: () => Readonly<Record<string, string>>
  readonly stopReviewing: (tabId: string) => void
  readonly accept: (id: string) => Promise<void>
  readonly settleAccepted: (id: string, savedId: string) => void
  readonly discard: (id: string) => void
  readonly toggleSelected: (id: string) => void
  readonly selectedIds: () => string[]
  readonly acceptSelected: () => Promise<void>
  readonly discardSelected: () => void
  readonly discardAll: (kind: string) => void
  readonly undoable: () => Undoable | null
  readonly undo: () => Promise<void>
}

export const UNDO_MS = MODULE_UNDO_MS
export const CLAUDE_SCOPES: readonly string[] = SCOPES

const waitingOf = (rows: unknown): Waiting[] =>
  (rows as Fields[]).map((row) => ({
    id: String(row['id']),
    kind: String(row['kind']),
    name: String(row['name'])
  }))

function undoableOf(undoable: unknown): Undoable | null {
  if (typeof undoable !== 'object' || undoable === null) return null
  const { verb, count, name } = undoable as Undoable
  return { verb, count, name }
}

function viewOf(store: Record<string, unknown>): ClaudeStore {
  const act =
    (name: string) =>
    (...given: unknown[]): Promise<void> =>
      Promise.resolve(ask(store[name], ...given)).then(() => undefined)
  return {
    loadConnection: act('loadConnection'),
    requestEnable: () => void ask(store['requestEnable']),
    cancelEnable: () => void ask(store['cancelEnable']),
    confirmEnable: act('confirmEnable'),
    disable: act('disable'),
    setScope: act('setScope'),
    isConfirming: () => store['isConfirming'] === true,
    isEnabled: () => ask(store['isEnabled']) === true,
    scopes: () => ({ ...(ask(store['scopes']) as Record<string, boolean>) }),
    error: () => (store['error'] as string | null) ?? null,
    loadApps: act('loadApps'),
    connectApp: act('connectApp'),
    apps: () => store['apps'] as Apps | null,
    connectResult: () => store['connectOutcome'] as { target: string; outcome: string } | null,
    loadActivity: act('loadActivity'),
    clearActivity: act('clearActivity'),
    activity: () => [...(store['activity'] as Logged[])],
    loadInbox: act('loadInbox'),
    pending: () => waitingOf(ask(store['pendingProposals'])),
    snippetProposals: () => waitingOf(ask(store['snippetProposals'])),
    diffProposals: () => waitingOf(ask(store['diffProposals'])),
    open: act('open'),
    reviewing: () => ({ ...(store['reviewing'] as Record<string, string>) }),
    stopReviewing: (tabId) => void ask(store['stopReviewing'], tabId),
    accept: act('accept'),
    settleAccepted: (id, savedId) => void ask(store['settleAccepted'], id, savedId),
    discard: (id) => void ask(store['discard'], id),
    toggleSelected: (id) => void ask(store['toggleSelected'], id),
    selectedIds: () => [...(store['selectedIds'] as string[])],
    acceptSelected: act('acceptSelected'),
    discardSelected: () => void ask(store['discardSelected']),
    discardAll: (kind) => void ask(store['discardAll'], kind),
    undoable: () => undoableOf(store['undoable']),
    undo: act('undo')
  }
}

export interface World {
  readonly main: Main
  readonly desk: Desk
  readonly store: ClaudeStore
}

// A fresh app: main as scripted, an empty library and no tabs, and the store.
export function openWorld(): Promise<World> {
  return Promise.resolve(freshWorld())
}

function freshWorld(): World {
  world.main = newMain()
  world.desk = newDesk()
  setActivePinia(createPinia())
  const useClaudeStore = createClaudeStore({ client, desk, onInboxChanged })
  const store = useClaudeStore() as unknown as Record<string, unknown>
  return { main: world.main, desk: world.desk, store: viewOf(store) }
}
