// The one file that knows where the Claude connection's renderer code lives,
// what the bridge to main looks like, and how a proposal reaches the app's own
// library and tabs. The suite beside it is frozen through the conversion; only
// these bindings move.
import { createPinia, setActivePinia } from 'pinia'
import { vi } from 'vitest'
import * as legacyLink from '../../../src/renderer/src/utils/claudeLink.js'
import { useSidebarNavKeys } from '../../../src/renderer/src/composables/useSidebarNavKeys.js'

type Fields = Readonly<Record<string, unknown>>

function ask(subject: unknown, ...given: readonly unknown[]): unknown {
  return (subject as (...passed: readonly unknown[]) => unknown)(...given)
}

// ── links to claude.ai ───────────────────────────────────────────────────────

export function isClaudeLink(text: string): boolean {
  return ask(legacyLink.isClaudeLink, text) as boolean
}

export function firstClaudeUrl(text: unknown): string | null {
  return ask(legacyLink.firstClaudeUrl, text) as string | null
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

export interface Grant {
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

export interface AppState {
  readonly isAvailable: boolean
  readonly status: string
}

export interface Apps {
  readonly code: AppState
  readonly desktop: AppState | null
}

export type Connected =
  | { readonly kind: 'connected'; readonly apps: Apps }
  | { readonly kind: 'canceled'; readonly apps: Apps }
  | { readonly kind: 'refused'; readonly reason: string; readonly apps?: Apps }

export interface Logged {
  readonly when: number
  readonly tool: string
  readonly touched: string | null
}

// Main, as the suite scripts it.
export interface Main {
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
export interface Desk {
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

const sidesOf = (snapshot: Fields): Fields => ({
  left: snapshot['pasteLeft'],
  right: snapshot['pasteRight'],
  leftName: snapshot['pasteLeftName']
})

vi.mock('../../../src/renderer/src/stores/snippetStore.js', () => ({
  useSnippetStore: (): Fields => ({
    add: (draft: Fields): Promise<string | null> => {
      world.desk.keptSnippets.push(draft)
      return Promise.resolve(world.desk.savedId)
    },
    remove: (id: string): void => {
      world.desk.forgotten.push(`snippet ${id}`)
    }
  })
}))

vi.mock('../../../src/renderer/src/stores/vaultStore.js', () => ({
  useVaultStore: (): Fields => ({
    ['save']: (name: string, _expiry: unknown, snapshot: Fields): Promise<string | null> => {
      world.desk.keptComparisons.push({ name, ...sidesOf(snapshot) })
      return Promise.resolve(world.desk.savedId)
    },
    remove: (id: string): void => {
      world.desk.forgotten.push(`comparison ${id}`)
    }
  })
}))

vi.mock('../../../src/renderer/src/stores/tabsStore.js', () => ({
  useTabsStore: (): Fields => ({
    openSnippet: (draft: Fields, title: string): string | null => {
      world.desk.openedSnippets.push({
        title,
        name: draft['initialName'],
        content: draft['initialContent'],
        language: draft['initialLanguage'],
        tags: draft['initialTags']
      })
      return world.desk.tabId
    },
    open: (snapshot: Fields, named: Fields): string | null => {
      world.desk.openedComparisons.push({ title: named['name'], ...sidesOf(snapshot) })
      return world.desk.tabId
    }
  })
}))

const legacyGrant = ({ isEnabled, scopes }: Grant): Fields => ({ enabled: isEnabled, scopes })
const legacyApp = (app: AppState | null): Fields | null =>
  app && { available: app.isAvailable, status: app.status }
const legacyApps = (apps: Apps): Fields => ({
  code: legacyApp(apps.code),
  desktop: legacyApp(apps.desktop)
})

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

function connectReply(answer: Connected): Fields {
  const apps = answer.apps ? { apps: legacyApps(answer.apps) } : {}
  if (answer.kind === 'connected') return { ok: true, ...apps }
  return answer.kind === 'canceled'
    ? { canceled: true, ...apps }
    : { error: answer.reason, ...apps }
}

const main = (): Main => world.main

// The bridge as the window sees it, over the main scripted now.
function bridge(): Fields {
  return {
    ['claudeConnection']: (): Promise<Fields> =>
      Promise.resolve({ ...legacyGrant(main().connection), keyError: false, setup: {} }),
    ['setClaudeConnection']: (grant: Fields): Promise<Fields> => {
      const asked = {
        isEnabled: grant['enabled'] === true,
        scopes: grant['scopes'] as Record<string, boolean>
      }
      main().asked.push(['setConnection', asked])
      const refusal = main().saveRefusal
      if (refusal !== null) return Promise.resolve({ error: refusal })
      world.main.connection = asked
      return Promise.resolve({ ...grant, keyError: false, setup: {} })
    },
    ['claudeApps']: (): Promise<Fields> => Promise.resolve(legacyApps(main().apps)),
    ['connectClaudeApp']: (target: unknown): Promise<Fields> => {
      main().asked.push(['connect', target])
      return Promise.resolve(connectReply(main().connectAnswer))
    },
    ['claudeActivity']: (): Promise<Fields[]> =>
      Promise.resolve(
        main().activity.map(({ when, tool, touched }) => ({
          ['at']: when,
          tool,
          ['item']: touched
        }))
      ),
    ['clearClaudeActivity']: (): Promise<Fields> => {
      main().asked.push(['clearActivity'])
      world.main.activity = []
      return Promise.resolve({ ok: true })
    },
    ['inboxList']: (): Promise<Fields[]> => Promise.resolve(main().proposals.map(summaryOf)),
    ['inboxRead']: (id: unknown): Promise<Fields | null> => {
      main().asked.push(['read', id])
      const found = main().proposals.find((proposal) => proposal.id === id)
      return Promise.resolve(found ? { ...summaryOf(found), body: found.body } : null)
    },
    ['inboxDiscard']: (id: unknown): Promise<Fields> => {
      main().asked.push(['discard', id])
      world.main.proposals = main().proposals.filter((proposal) => proposal.id !== id)
      return Promise.resolve({ ok: true })
    },
    ['onInboxChanged']: (listener: () => Promise<void>): void => {
      main().asked.push(['watchInbox'])
      world.main.announceInbox = listener
    }
  }
}

// ── the store ────────────────────────────────────────────────────────────────

export interface Waiting {
  readonly id: string
  readonly kind: string
  readonly name: string
}

export interface Undoable {
  readonly verb: string
  // How many proposals it covers, and the name of the first.
  readonly count: number
  readonly name: string
}

export interface ClaudeStore {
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

export const UNDO_MS = 8000
export const CLAUDE_SCOPES = ['snippets', 'diffs', 'compare', 'proposeSnippets', 'proposeDiffs']

const waitingOf = (rows: unknown): Waiting[] =>
  (rows as Fields[]).map((row) => ({
    id: String(row['id']),
    kind: String(row['kind']),
    name: String(row['name'])
  }))

function appsOf(apps: unknown): Apps | null {
  if (typeof apps !== 'object' || apps === null) return null
  const state = (app: unknown): AppState | null =>
    typeof app === 'object' && app !== null
      ? {
          isAvailable: (app as Fields)['available'] === true,
          status: String((app as Fields)['status'])
        }
      : null
  const { code, desktop } = apps as Fields
  return { code: state(code) ?? { isAvailable: false, status: 'unknown' }, desktop: state(desktop) }
}

function undoableOf(undoable: unknown): Undoable | null {
  if (typeof undoable !== 'object' || undoable === null) return null
  const fields = undoable as Fields
  return { verb: String(fields['verb']), count: Number(fields['n']), name: String(fields['name']) }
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
    isConfirming: () => store['confirming'] === true,
    isEnabled: () => store['enabled'] === true,
    scopes: () => ({ ...(store['scopes'] as Record<string, boolean>) }),
    error: () => (store['error'] as string | null) ?? null,
    loadApps: act('loadApps'),
    connectApp: act('connectApp'),
    apps: () => appsOf(store['apps']),
    connectResult: () => store['connectResult'] as { target: string; outcome: string } | null,
    loadActivity: act('loadActivity'),
    clearActivity: act('clearActivity'),
    activity: () =>
      (store['activity'] as Fields[]).map((entry) => ({
        when: Number(entry['at']),
        tool: String(entry['tool']),
        touched: typeof entry['item'] === 'string' ? entry['item'] : null
      })),
    loadInbox: act('loadInbox'),
    pending: () => waitingOf(store['pending']),
    snippetProposals: () => waitingOf(store['snippetProposals']),
    diffProposals: () => waitingOf(store['diffProposals']),
    open: act('open'),
    reviewing: () => ({ ...(store['reviewing'] as Record<string, string>) }),
    stopReviewing: (tabId) => void ask(store['stopReviewing'], tabId),
    accept: act('accept'),
    settleAccepted: (id, savedId) => void ask(store['settleAccepted'], id, savedId),
    discard: (id) => void ask(store['discard'], id),
    toggleSelected: (id) => void ask(store['toggleSelected'], id),
    selectedIds: () => [...(store['selected'] as string[])],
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
export async function openWorld(): Promise<World> {
  world.main = newMain()
  world.desk = newDesk()
  setActivePinia(createPinia())
  Object.assign(window, { api: bridge() })
  // The store keeps what it listens to outside itself, so it is loaded afresh.
  vi.resetModules()
  const { useClaudeStore } =
    (await import('../../../src/renderer/src/features/claude/claudeStore.js')) as unknown as {
      useClaudeStore: () => Record<string, unknown>
    }
  return { main: world.main, desk: world.desk, store: viewOf(useClaudeStore()) }
}
