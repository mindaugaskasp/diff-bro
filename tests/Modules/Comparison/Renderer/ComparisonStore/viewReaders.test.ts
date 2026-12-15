import { describe, expect, it } from 'vitest'
import { fileAt, openComparison } from '../../../../Characterisation/Comparison/storeSubject'

// The legacy getters for the viewer kind, the semantic kind and the
// streamed flag fed each other, so one could read stale after another was
// read first.
describe('the viewer a comparison is read by, asked in any order', () => {
  it('follows the semantic view whichever of the two kinds is asked first', () => {
    const { store } = openComparison()
    store.receive('left', fileAt('a.json', '{"a":1}'))
    store.receive('right', fileAt('b.json', '{"a":2}'))
    expect([store.semanticKind(), store.comparableKind()]).toEqual([null, 'text'])
    store.semanticView = true
    expect([store.semanticKind(), store.comparableKind(), store.isStreamed()]).toEqual([
      'tree',
      'tree',
      false
    ])
    store.semanticView = false
    expect([store.comparableKind(), store.semanticKind()]).toEqual(['text', null])
  })

  it('is streamed whichever reader is asked first, with the semantic view on or off', () => {
    const { store } = openComparison()
    store.receive('left', fileAt('a.txt'))
    store.receive('right', { path: '/big/app.log', name: 'app.log', kind: 'streamed', size: 9 })
    store.semanticView = true
    expect([
      store.semanticKind(),
      store.isStreamed(),
      store.comparableKind(),
      store.canSave()
    ]).toEqual([null, true, 'streamed', false])
  })
})

describe('what a comparison says of itself with a side missing', () => {
  it('has no tree to compare', () => {
    const { store } = openComparison()
    expect(store.structureDiff()).toBeNull()
    store.receive('left', fileAt('a.json', '{"a":1}'))
    expect(store.structureDiff()).toBeNull()
  })

  it('has no grids where the grid view is asked of text that is not delimited', () => {
    const { store } = openComparison()
    store.receive('left', fileAt('a.txt', 'one line'))
    store.receive('right', fileAt('b.txt', 'another'))
    store.semanticView = true
    expect(store.gridSheets()).toEqual({ left: [], right: [] })
  })
})

describe('the view of a comparison, as the chrome reads it', () => {
  it('is whether it is ready, its mode, the viewer it is read by and how it is laid out', () => {
    const { typed: store } = openComparison()
    expect(store.view()).toEqual({
      isReady: false,
      mode: store.mode,
      comparableKind: 'text',
      isSideBySide: store.renderSideBySide
    })
    store.receive('left', fileAt('a.txt'))
    store.receive('right', fileAt('b.txt'))
    expect(store.view().isReady).toBe(true)
  })
})
