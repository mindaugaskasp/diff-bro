import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useClaudeStore } from '../../../../src/App/RendererProcess/Claude/useClaudeStore'
import { recordingApi } from '../recordingApi'

const WAITING = [{ id: 'proposal-1', kind: 'snippet', name: 'Proposed' }]
const APPS_LEFT = { ok: false, error: { code: 'cancelled', apps: [] } }
const ABSENT = { isAvailable: false, status: 'absent' }
const APPS = { ok: true, value: { code: ABSENT, desktop: null } }
const NO_SCOPES = {
  snippets: false,
  diffs: false,
  compare: false,
  proposeSnippets: false,
  proposeDiffs: false
}
const CONNECTION = {
  ok: true,
  value: {
    isEnabled: true,
    scopes: NO_SCOPES,
    hasKeyError: false,
    setup: { cli: '', desktopJson: '' }
  }
}

const isReload = (listener: unknown): listener is () => Promise<void> =>
  typeof listener === 'function'

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('useClaudeStore', () => {
  it('asks main through window.api about the connection and the apps', async () => {
    const api = recordingApi({
      claudeConnection: async () => Promise.resolve(CONNECTION),
      claudeApps: async () => Promise.resolve(APPS),
      claudeActivity: async () => Promise.resolve({ ok: true, value: [] }),
      connectClaudeApp: async () => Promise.resolve(APPS_LEFT)
    })
    const claude = useClaudeStore()
    await claude.loadConnection()
    await claude.disable()
    await claude.loadApps()
    await claude.connectApp('code')
    await claude.loadActivity()
    await claude.clearActivity()
    expect(api.calls.map((call) => [call.channel, call.given[0]])).toEqual([
      ['claudeConnection', {}],
      ['setClaudeConnection', expect.objectContaining({ isEnabled: false })],
      ['claudeApps', {}],
      ['connectClaudeApp', { target: 'code' }],
      ['claudeActivity', {}],
      ['clearClaudeActivity', {}]
    ])
  })

  it('reads, discards and reloads the inbox when main says it changed', async () => {
    const heard: (() => Promise<void>)[] = []
    const api = recordingApi({
      inboxList: async () => Promise.resolve({ ok: true, value: WAITING }),
      inboxRead: async () => Promise.resolve({ ok: true, value: null }),
      onInboxChanged: (listener: unknown): void => {
        if (isReload(listener)) heard.push(listener)
      }
    })
    const claude = useClaudeStore()
    await claude.loadInbox()
    await claude.readProposal('proposal-1')
    claude.discard('proposal-1')
    await claude.finalize()
    await heard[0]?.()
    expect(api.calls.map((call) => call.channel)).toEqual([
      'onInboxChanged',
      'inboxList',
      'inboxRead',
      'inboxList',
      'inboxDiscard',
      'inboxList'
    ])
  })
})
