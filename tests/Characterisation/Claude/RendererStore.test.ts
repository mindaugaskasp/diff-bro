import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  CLAUDE_SCOPES,
  type Proposal,
  UNDO_MS,
  type World,
  firstClaudeUrl,
  isClaudeLink,
  openWorld,
  sidebarKey
} from './rendererSubject'

const allScopes = (isOn: boolean): Record<string, boolean> =>
  Object.fromEntries(CLAUDE_SCOPES.map((scope) => [scope, isOn]))

const FIX: Proposal = {
  id: 'p1',
  kind: 'snippet',
  name: 'Fix',
  body: { name: 'Fix', content: 'select 1', language: 'sql', tags: ['db'], note: 'why' }
}
const PLAIN: Proposal = {
  id: 'p3',
  kind: 'snippet',
  name: 'Plain',
  body: { name: 'Plain', content: 'x' }
}
const BEFORE_AFTER: Proposal = {
  id: 'p2',
  kind: 'comparison',
  name: 'Before/after',
  body: { name: 'Before/after', left: 'a', right: 'b', note: '' }
}

let app: World

beforeEach(async () => {
  app = await openWorld()
  app.main.connection = { isEnabled: false, scopes: allScopes(false) }
  app.main.proposals = [FIX, BEFORE_AFTER, PLAIN]
})

afterEach(() => {
  vi.useRealTimers()
})

const discards = (): unknown[] =>
  app.main.asked.filter((asked) => asked[0] === 'discard').map((asked) => asked[1])

describe('the connection switch', () => {
  it('is off, with every scope off, before main has answered', () => {
    expect(app.store.isEnabled()).toBe(false)
    expect(app.store.scopes()).toEqual(allScopes(false))
  })

  // Turning it on shares the library with another app: it waits for a yes.
  it('asks nothing of main until the warning is confirmed', async () => {
    await app.store.loadConnection()
    app.store.requestEnable()
    expect(app.store.isConfirming()).toBe(true)
    app.store.cancelEnable()
    expect(app.store.isConfirming()).toBe(false)
    expect(app.main.asked).toEqual([])
    app.store.requestEnable()
    await app.store.confirmEnable()
    expect(app.store.isConfirming()).toBe(false)
    expect(app.main.asked).toEqual([
      ['setConnection', { isEnabled: true, scopes: allScopes(false) }]
    ])
    expect(app.store.isEnabled()).toBe(true)
  })

  it('sets one scope and keeps the rest, only while it is on and only a scope there is', async () => {
    await app.store.loadConnection()
    await app.store.setScope('snippets', true)
    expect(app.main.asked).toEqual([])
    app.main.connection = { isEnabled: true, scopes: { ...allScopes(false), diffs: true } }
    await app.store.loadConnection()
    await app.store.setScope('admin', true)
    await app.store.setScope('snippets', 'yes')
    await app.store.setScope('snippets', true)
    expect(app.main.asked).toEqual([
      ['setConnection', { isEnabled: true, scopes: { ...allScopes(false), diffs: true } }],
      [
        'setConnection',
        { isEnabled: true, scopes: { ...allScopes(false), diffs: true, snippets: true } }
      ]
    ])
    expect(app.store.scopes()).toEqual({ ...allScopes(false), diffs: true, snippets: true })
  })

  it('takes every scope away when it is switched off', async () => {
    app.main.connection = { isEnabled: true, scopes: allScopes(true) }
    await app.store.loadConnection()
    await app.store.disable()
    expect(app.main.asked).toEqual([
      ['setConnection', { isEnabled: false, scopes: allScopes(false) }]
    ])
    expect(app.store.isEnabled()).toBe(false)
  })

  it('keeps what it showed and says why when main refuses, until a change goes through', async () => {
    app.main.connection = { isEnabled: true, scopes: allScopes(false) }
    await app.store.loadConnection()
    app.main.saveRefusal = 'vault-key-unavailable'
    await app.store.setScope('snippets', true)
    expect(app.store.error()).toBe('vault-key-unavailable')
    expect(app.store.scopes()).toEqual(allScopes(false))
    app.main.saveRefusal = null
    await app.store.setScope('snippets', true)
    expect(app.store.error()).toBeNull()
  })

  it('shows what Claude did, and nothing once cleared', async () => {
    app.main.activity = [{ when: 2, tool: 'get_snippet', touched: 'Fix' }]
    await app.store.loadActivity()
    expect(app.store.activity()).toEqual([{ when: 2, tool: 'get_snippet', touched: 'Fix' }])
    await app.store.clearActivity()
    expect(app.store.activity()).toEqual([])
    expect(app.main.asked).toEqual([['clearActivity']])
  })
})

describe('the Claude apps', () => {
  const connected = { code: { isAvailable: true, status: 'current' }, desktop: null }

  it('are what main found', async () => {
    expect(app.store.apps()).toBeNull()
    app.main.apps = connected
    await app.store.loadApps()
    expect(app.store.apps()).toEqual(connected)
  })

  // The window names a target; main works out the command.
  it('are connected by name, and show what main reports back', async () => {
    app.main.connectAnswer = { kind: 'connected', apps: connected }
    await app.store.connectApp('code')
    expect(app.main.asked).toEqual([['connect', 'code']])
    expect(app.store.apps()).toEqual(connected)
    expect(app.store.connectResult()).toEqual({ target: 'code', outcome: 'ok' })
  })

  it('say why a connect failed, against the app it was for', async () => {
    app.main.connectAnswer = { kind: 'refused', reason: 'not-installed', apps: connected }
    await app.store.connectApp('desktop')
    expect(app.store.connectResult()).toEqual({ target: 'desktop', outcome: 'not-installed' })
    expect(app.store.apps()).toEqual(connected)
  })

  it('say nothing when the user cancelled, and forget an earlier outcome', async () => {
    app.main.connectAnswer = { kind: 'connected', apps: connected }
    await app.store.connectApp('code')
    app.main.connectAnswer = { kind: 'canceled', apps: connected }
    await app.store.connectApp('code')
    expect(app.store.connectResult()).toBeNull()
  })
})

describe('what waits in the inbox', () => {
  it('is listed in two groups, and read again when main says it changed', async () => {
    await app.store.loadInbox()
    expect(app.store.snippetProposals().map((waiting) => waiting.id)).toEqual(['p1', 'p3'])
    expect(app.store.diffProposals()).toEqual([
      { id: 'p2', kind: 'comparison', name: 'Before/after' }
    ])
    app.main.proposals = [PLAIN]
    await app.main.announceInbox()
    expect(app.store.pending().map((waiting) => waiting.id)).toEqual(['p3'])
    await app.store.loadInbox()
    expect(app.main.asked.filter((asked) => asked[0] === 'watchInbox')).toHaveLength(1)
  })

  // Reviewing saves nothing: the proposal opens as an unsaved document.
  it('opens a snippet for review as a draft, and a comparison as two pasted sides', async () => {
    await app.store.loadInbox()
    await app.store.open('p1')
    expect(app.desk.openedSnippets).toEqual([
      { title: 'Fix', name: 'Fix', content: 'select 1', language: 'sql', tags: ['db'] }
    ])
    await app.store.open('p3')
    expect(app.desk.openedSnippets[1]).toMatchObject({ language: 'auto', tags: [] })
    app.desk.tabId = 'tab-2'
    await app.store.open('p2')
    expect(app.desk.openedComparisons).toEqual([
      { title: 'Before/after', left: 'a', right: 'b', leftName: 'Before/after' }
    ])
    expect(app.store.reviewing()).toEqual({ 'tab-1': 'p3', 'tab-2': 'p2' })
    expect(app.desk.keptSnippets).toEqual([])
    expect(app.desk.keptComparisons).toEqual([])
    expect(discards()).toEqual([])
  })

  it('forgets which proposal a tab was reviewing once the tab closes or never opened', async () => {
    await app.store.loadInbox()
    await app.store.open('p1')
    app.store.stopReviewing('tab-1')
    app.store.stopReviewing('no-such-tab')
    expect(app.store.reviewing()).toEqual({})
    app.desk.tabId = null
    await app.store.open('p2')
    expect(app.store.reviewing()).toEqual({})
  })

  it('reads the inbox again instead of acting on a proposal that has gone', async () => {
    await app.store.loadInbox()
    app.main.proposals = [PLAIN]
    await app.store.open('p1')
    await app.store.accept('p1')
    expect(app.desk.openedSnippets).toEqual([])
    expect(app.desk.keptSnippets).toEqual([])
    expect(app.store.undoable()).toBeNull()
    expect(app.store.pending().map((waiting) => waiting.id)).toEqual(['p3'])
  })
})

describe('accepting and discarding', () => {
  beforeEach(async () => {
    vi.useFakeTimers()
    await app.store.loadInbox()
  })

  // Accept goes through the app's own library, as if the user had made it.
  it('keeps an accepted snippet or comparison in the library, as Claude proposed it', async () => {
    await app.store.accept('p1')
    expect(app.desk.keptSnippets).toEqual([
      { name: 'Fix', content: 'select 1', language: 'sql', tags: ['db'] }
    ])
    await app.store.accept('p3')
    expect(app.desk.keptSnippets[1]).toEqual({
      name: 'Plain',
      content: 'x',
      language: undefined,
      tags: undefined
    })
    await app.store.accept('p2')
    expect(app.desk.keptComparisons).toEqual([
      { name: 'Before/after', left: 'a', right: 'b', leftName: 'Before/after' }
    ])
  })

  it('leaves the proposal waiting when the library could not keep it', async () => {
    app.desk.savedId = null
    await app.store.accept('p1')
    expect(app.store.pending()).toHaveLength(3)
    expect(app.store.undoable()).toBeNull()
  })

  // Off the list at once; out of the inbox only when it can no longer be undone.
  it('hides a proposal at once, and takes it out of the inbox eight seconds later', async () => {
    await app.store.accept('p1')
    expect(app.store.pending().map((waiting) => waiting.id)).toEqual(['p2', 'p3'])
    expect(app.store.undoable()).toEqual({ verb: 'accepted', count: 1, name: 'Fix' })
    await vi.advanceTimersByTimeAsync(UNDO_MS - 1)
    expect(discards()).toEqual([])
    await vi.advanceTimersByTimeAsync(1)
    expect(discards()).toEqual(['p1'])
    expect(app.store.undoable()).toBeNull()
    expect(UNDO_MS).toBe(8000)
  })

  it('undoes an accept: what was kept goes, and the proposal is back', async () => {
    await app.store.accept('p1')
    await app.store.undo()
    expect(app.desk.forgotten).toEqual(['snippet saved-1'])
    expect(app.store.pending()).toHaveLength(3)
    expect(app.store.undoable()).toBeNull()
    await vi.advanceTimersByTimeAsync(UNDO_MS)
    expect(discards()).toEqual([])
    await app.store.accept('p2')
    await app.store.undo()
    expect(app.desk.forgotten).toEqual(['snippet saved-1', 'comparison saved-1'])
  })

  it('undoes a discard, which kept nothing to take back', async () => {
    app.store.discard('p2')
    expect(app.store.undoable()).toEqual({ verb: 'discarded', count: 1, name: 'Before/after' })
    expect(app.store.pending().map((waiting) => waiting.id)).toEqual(['p1', 'p3'])
    await app.store.undo()
    expect(app.desk.forgotten).toEqual([])
    expect(app.store.pending()).toHaveLength(3)
  })

  // Only the latest act can be undone: a new one finishes the one before.
  it('finishes the act before when another is made', async () => {
    app.store.discard('p1')
    app.store.discard('p2')
    await vi.advanceTimersByTimeAsync(0)
    expect(discards()).toEqual(['p1'])
    expect(app.store.undoable()).toMatchObject({ name: 'Before/after' })
    await app.store.undo()
    expect(app.store.pending().map((waiting) => waiting.id)).toEqual(['p2', 'p3'])
  })

  it('accepts what is selected together, and one undo takes it all back', async () => {
    app.store.toggleSelected('p1')
    app.store.toggleSelected('p2')
    app.store.toggleSelected('p3')
    app.store.toggleSelected('p3')
    expect(app.store.selectedIds()).toEqual(['p1', 'p2'])
    await app.store.acceptSelected()
    expect(app.store.selectedIds()).toEqual([])
    expect(app.store.undoable()).toEqual({ verb: 'accepted', count: 2, name: 'Fix' })
    expect(app.store.pending().map((waiting) => waiting.id)).toEqual(['p3'])
    await app.store.undo()
    expect(app.desk.forgotten).toEqual(['snippet saved-1', 'comparison saved-1'])
    expect(app.store.pending()).toHaveLength(3)
  })

  it('discards what is selected together, or every proposal of one kind and no other', async () => {
    app.store.toggleSelected('p1')
    app.store.toggleSelected('p2')
    app.store.discardSelected()
    expect(app.store.undoable()).toEqual({ verb: 'discarded', count: 2, name: 'Fix' })
    expect(app.store.selectedIds()).toEqual([])
    await app.store.undo()
    app.store.discardAll('snippet')
    expect(app.store.pending().map((waiting) => waiting.id)).toEqual(['p2'])
    expect(app.store.undoable()).toEqual({ verb: 'discarded', count: 2, name: 'Fix' })
    await vi.advanceTimersByTimeAsync(UNDO_MS)
    expect(discards()).toEqual(['p1', 'p3'])
  })

  it('has nothing to discard, accept or undo in an empty selection', async () => {
    app.store.discardSelected()
    await app.store.acceptSelected()
    app.store.discardAll('nothing-of-this-kind')
    await app.store.undo()
    expect(app.store.undoable()).toBeNull()
    expect(app.main.asked.filter((asked) => asked[0] !== 'watchInbox')).toEqual([])
  })

  // A reviewed tab saves the reader's own version; the proposal is filed away with it.
  it('settles a proposal accepted from its own tab with what that tab saved', async () => {
    app.store.settleAccepted('p1', 'mine-7')
    expect(app.store.undoable()).toEqual({ verb: 'accepted', count: 1, name: 'Fix' })
    expect(app.desk.keptSnippets).toEqual([])
    await app.store.undo()
    expect(app.desk.forgotten).toEqual(['snippet mine-7'])
  })
})

describe('a link to claude.ai', () => {
  it('is text that is nothing but one, on one line', () => {
    expect(isClaudeLink('https://claude.ai/chat/abc')).toBe(true)
    expect(isClaudeLink('HTTPS://WWW.CLAUDE.AI/')).toBe(true)
    for (const text of [
      'http://claude.ai/chat/abc',
      'https://claude.ai.evil.example/x',
      'https://evil.example/claude.ai/',
      'see https://claude.ai/chat/abc',
      'https://claude.ai/chat/abc\nmore',
      'https://claude.ai/a b',
      ''
    ]) {
      expect(isClaudeLink(text)).toBe(false)
    }
  })

  it('is found anywhere in a text, the first one, or not at all', () => {
    expect(firstClaudeUrl('see https://claude.ai/chat/abc and https://claude.ai/x')).toBe(
      'https://claude.ai/chat/abc'
    )
    expect(firstClaudeUrl('https://www.claude.ai/artifacts/1\nnext')).toBe(
      'https://www.claude.ai/artifacts/1'
    )
    for (const text of ['https://example.com', 'http://claude.ai/x', '', null, undefined, 7]) {
      expect(firstClaudeUrl(text)).toBeNull()
    }
  })
})

describe('the keys of the five places in the sidebar', () => {
  const places = ['home', 'diffs', 'snippets', 'tools', 'keys']

  it.each([
    ['ArrowRight', 'home', 'diffs'],
    ['ArrowDown', 'diffs', 'snippets'],
    ['ArrowRight', 'keys', 'home'],
    ['ArrowLeft', 'home', 'keys'],
    ['ArrowUp', 'tools', 'snippets'],
    ['Home', 'tools', 'home'],
    ['End', 'diffs', 'keys']
  ])('%s from %s goes to %s, and swallows the key', (key, current, selected) => {
    expect(sidebarKey(places, current, key)).toEqual({ selected, isSwallowed: true })
  })

  it.each([['Enter'], ['a'], ['Tab'], ['toString'], ['constructor']])('%s moves nothing', (key) => {
    expect(sidebarKey(places, 'home', key)).toEqual({ selected: null, isSwallowed: false })
  })

  it('moves nothing when there are no places', () => {
    expect(sidebarKey([], 'home', 'End')).toEqual({ selected: null, isSwallowed: false })
  })
})
