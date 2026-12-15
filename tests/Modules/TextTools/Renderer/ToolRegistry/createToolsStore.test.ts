import { describe, expect, it } from 'vitest'
import { openToolsWorld } from './toolsWorld'

describe('createToolsStore', () => {
  it('starts with no pins when nothing was kept', () => {
    const { store } = openToolsWorld()
    expect(store.pinned).toEqual([])
    expect(store.pinnedCount).toBe(0)
    expect(store.total).toBe(12)
    expect(store.rows[0]?.id).toBe('base64')
  })

  it('keeps known pins once each, and drops the rest of a hand-edited file', () => {
    const { store } = openToolsWorld({ pinned: ['jwt', 'gone', 'jwt', 7, 'url'] })
    expect(store.pinned).toEqual(['jwt', 'url'])
    expect(store.isPinned('url')).toBe(true)
    expect(store.rows.slice(0, 3).map((row) => row.id)).toEqual(['jwt', 'url', 'base64'])
  })

  it('reads no pins from a kept state that holds no list', () => {
    expect(openToolsWorld({ pinned: 'jwt' }).store.pinned).toEqual([])
    expect(openToolsWorld('jwt').store.pinned).toEqual([])
  })

  it('pins and unpins a tool, keeping the pins each time', () => {
    const { store, kept } = openToolsWorld()
    store.togglePin('regex')
    expect(kept.get('tools')).toEqual({ pinned: ['regex'] })
    store.togglePin('regex')
    expect(store.pinned).toEqual([])
    expect(kept.get('tools')).toEqual({ pinned: [] })
  })

  it('pins nothing for a tool the registry does not have', () => {
    const { store, kept } = openToolsWorld()
    store.togglePin('gone')
    expect(store.pinned).toEqual([])
    expect(kept.get('tools')).toBeNull()
  })
})
