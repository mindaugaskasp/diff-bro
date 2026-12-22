import { type Pinia, createPinia, setActivePinia } from 'pinia'
import type { ClaudeClient } from '../../../../src/Modules/Claude/Contract/ClaudeClient'
import type {
  ClaudeStore,
  Connection,
  Opened
} from '../../../../src/Modules/Claude/Renderer/ClaudeStore'
import { createClaudeStore } from '../../../../src/Modules/Claude/Renderer/createClaudeStore'
import type { ClaudeStorePorts } from '../../../../src/Modules/Claude/Renderer/ClaudeStorePorts'
import type { Desk } from '../../../../src/Modules/Claude/Renderer/Desk'

type Reply<TMethod extends keyof ClaudeClient> = Awaited<ReturnType<ClaudeClient[TMethod]>>
type Apps = Extract<Reply<'claudeApps'>, { ok: true }>['value']
type Logged = Extract<Reply<'claudeActivity'>, { ok: true }>['value'][number]

export const ALL_OFF: Connection['scopes'] = {
  snippets: false,
  diffs: false,
  compare: false,
  proposeSnippets: false,
  proposeDiffs: false
}

export const SETUP: Connection['setup'] = {
  cli: 'claude mcp add diffbro',
  desktopJson: '{"mcpServers":{}}'
}

// Main, as a test scripts it.
interface Main {
  connection: Connection
  // Why main refuses the next change of the connection, if it does.
  saveRefusal: 'vault-key-unavailable' | null
  // A request the bridge refuses for its shape throws instead of answering.
  isSaveRejected: boolean
  apps: Apps
  connectReply: Reply<'connectClaudeApp'>
  activity: Logged[]
  proposals: Opened[]
  // Every question asked of main, in order.
  readonly asked: string[]
}

// The app's own library and tabs, as a proposal reaches them.
interface DeskRecord {
  savedId: string | null
  tabId: string | null
  readonly done: string[]
}

export interface ClaudeWorld {
  readonly main: Main
  readonly desk: DeskRecord
  readonly store: ClaudeStore
  readonly pinia: Pinia
}

export function proposalOf(id: string, changes: Partial<Opened> = {}): Opened {
  return {
    id,
    kind: 'snippet',
    createdAt: 1,
    expiresAt: 2,
    name: `Proposal ${id}`,
    note: '',
    language: null,
    tags: [],
    body: { name: `Proposal ${id}`, content: 'select 1' },
    ...changes
  }
}

function newMain(): Main {
  const apps: Apps = { code: { isAvailable: true, status: 'absent' }, desktop: null }
  return {
    connection: { isEnabled: false, scopes: ALL_OFF, hasKeyError: false, setup: SETUP },
    saveRefusal: null,
    isSaveRejected: false,
    apps,
    connectReply: { ok: true, value: { kind: 'canceled', apps } },
    activity: [],
    proposals: [],
    asked: []
  }
}

const world: { main: Main; desk: DeskRecord } = {
  main: newMain(),
  desk: { savedId: 'saved-1', tabId: 'tab-1', done: [] }
}

function setConnection(
  grant: Parameters<ClaudeClient['setClaudeConnection']>[0]
): Reply<'setClaudeConnection'> {
  const { main } = world
  main.asked.push(`set ${String(grant.isEnabled)}`)
  if (main.isSaveRejected) throw new Error('the bridge refused the request')
  if (main.saveRefusal !== null) return { ok: false, error: main.saveRefusal }
  main.connection = {
    ...main.connection,
    isEnabled: grant.isEnabled,
    scopes: { ...ALL_OFF, ...grant.scopes }
  }
  return { ok: true, value: main.connection }
}

const summaryOf = (opened: Opened): Omit<Opened, 'body'> => {
  const { id, kind, createdAt, expiresAt, name, note, language, tags } = opened
  return { id, kind, createdAt, expiresAt, name, note, language, tags }
}

const client: ClaudeClient = {
  claudeConnection: () => Promise.resolve({ ok: true, value: world.main.connection }),
  setClaudeConnection: (grant) => Promise.resolve().then(() => setConnection(grant)),
  claudeApps: () => Promise.resolve({ ok: true, value: world.main.apps }),
  connectClaudeApp: ({ target }) => {
    world.main.asked.push(`connect ${target}`)
    return Promise.resolve(world.main.connectReply)
  },
  claudeActivity: () => Promise.resolve({ ok: true, value: world.main.activity }),
  clearClaudeActivity: () => {
    world.main.asked.push('clear activity')
    world.main.activity = []
    return Promise.resolve({ ok: true, value: null })
  },
  inboxList: () => Promise.resolve({ ok: true, value: world.main.proposals.map(summaryOf) }),
  inboxRead: ({ id }) => {
    world.main.asked.push(`read ${id}`)
    const found = world.main.proposals.find((proposal) => proposal.id === id) ?? null
    return Promise.resolve({ ok: true, value: found })
  },
  inboxDiscard: ({ id }) => {
    world.main.asked.push(`discard ${id}`)
    world.main.proposals = world.main.proposals.filter((proposal) => proposal.id !== id)
    return Promise.resolve({ ok: true, value: true })
  }
}

const desk: Desk = {
  keepSnippet: (snippet) => {
    world.desk.done.push(`keep snippet ${snippet.name}`)
    return Promise.resolve(world.desk.savedId)
  },
  keepComparison: (name) => {
    world.desk.done.push(`keep comparison ${name}`)
    return Promise.resolve(world.desk.savedId)
  },
  forgetSnippet: (savedId): void => {
    world.desk.done.push(`forget snippet ${savedId}`)
  },
  forgetComparison: (savedId): void => {
    world.desk.done.push(`forget comparison ${savedId}`)
  },
  openSnippetDraft: (_draft, title) => {
    world.desk.done.push(`open snippet ${title}`)
    return world.desk.tabId
  },
  openComparison: (_sides, title) => {
    world.desk.done.push(`open comparison ${title}`)
    return world.desk.tabId
  }
}

const onInboxChanged: ClaudeStorePorts['onInboxChanged'] = () => undefined

// A fresh window: main as scripted, an empty library, and the store over both.
export function openClaudeWorld(): ClaudeWorld {
  world.main = newMain()
  world.desk = { savedId: 'saved-1', tabId: 'tab-1', done: [] }
  const pinia = createPinia()
  setActivePinia(pinia)
  const store = createClaudeStore({ client, desk, onInboxChanged })(pinia)
  return { main: world.main, desk: world.desk, store, pinia }
}
