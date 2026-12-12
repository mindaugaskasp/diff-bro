import { describe, expect, it } from 'vitest'
import { fileAt, openComparison } from '../../../Characterisation/Comparison/storeSubject'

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
