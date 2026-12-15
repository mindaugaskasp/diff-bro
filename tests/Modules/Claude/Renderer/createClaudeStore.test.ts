import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { UNDO_MS } from '../../../../src/Modules/Claude/Renderer/undoMs'
import { type ClaudeWorld, openClaudeWorld, proposalOf } from './claudeWorld'

let app: ClaudeWorld

beforeEach(() => {
  app = openClaudeWorld()
})

afterEach(() => {
  vi.useRealTimers()
})

const undone = (): { verb: string; count: number; name: string } | null => {
  const { undoable } = app.store
  return undoable && { verb: undoable.verb, count: undoable.count, name: undoable.name }
}

describe('the connection', () => {
  it('reads a request the bridge refuses as a bad request, and keeps what main said', async () => {
    await app.store.loadConnection()
    app.main.isSaveRejected = true
    await app.store.confirmEnable()
    expect(app.store.error).toBe('bad-request')
    expect(app.store.isEnabled()).toBe(false)
  })

  it('shows what main answers for the apps and the activity', async () => {
    app.main.activity = [{ when: 5, tool: 'list_snippets', touched: null }]
    await app.store.loadApps()
    await app.store.loadActivity()
    expect(app.store.apps).toEqual(app.main.apps)
    expect(app.store.activity).toEqual([{ when: 5, tool: 'list_snippets', touched: null }])
  })
})

describe('choosing proposals', () => {
  it('clears every choice at once', () => {
    app.store.toggleSelected('p1')
    app.store.toggleSelected('p2')
    app.store.clearSelected()
    expect(app.store.selectedIds).toEqual([])
  })

  it('accepts the chosen proposals that are still there, and passes over one that is gone', async () => {
    app.main.proposals = [proposalOf('p1'), proposalOf('p2')]
    await app.store.loadInbox()
    app.store.toggleSelected('p1')
    app.store.toggleSelected('gone')
    await app.store.acceptSelected()
    expect(undone()).toEqual({ verb: 'accepted', count: 1, name: 'Proposal p1' })
    expect(app.desk.done).toEqual(['keep snippet Proposal p1'])
  })

  it('settles nothing when every chosen proposal is gone', async () => {
    app.store.toggleSelected('gone')
    await app.store.acceptSelected()
    expect(app.store.undoable).toBeNull()
    expect(app.store.selectedIds).toEqual([])
  })
})

describe('a proposal the inbox no longer lists', () => {
  it('is still filed away once its tab was saved, as a snippet', () => {
    app.store.settleAccepted('gone', 'saved-9')
    expect(undone()).toEqual({ verb: 'accepted', count: 1, name: '' })
    app.store.undo()
    expect(app.desk.done).toEqual(['forget snippet saved-9'])
  })

  it('is still discarded by its id', async () => {
    vi.useFakeTimers()
    app.store.discard('gone')
    expect(undone()).toEqual({ verb: 'discarded', count: 1, name: '' })
    await vi.advanceTimersByTimeAsync(UNDO_MS)
    expect(app.main.asked).toEqual(['discard gone'])
  })
})

describe('finishing', () => {
  it('discards nothing when nothing waits to be undone', async () => {
    await app.store.finalize()
    expect(app.main.asked).toEqual([])
    expect(app.store.undoable).toBeNull()
  })
})
