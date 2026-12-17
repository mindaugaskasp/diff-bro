import { describe, expect, it } from 'vitest'
import { openComparison } from '../../../../Characterisation/Comparison/storeSubject'

describe('what a viewer tells the comparison of what it drew', () => {
  it('is the lines added and removed, or that there is no diff to count yet', () => {
    const { typed: store } = openComparison()
    store.showStats({ additions: 2, deletions: 1 })
    expect(store.stats).toEqual({ additions: 2, deletions: 1 })
    store.showStats(null)
    expect(store.stats).toBeNull()
  })

  it('is that the screen now shows what was asked for, once each time', () => {
    const { typed: store } = openComparison()
    const before = store.diffRevision
    store.markDrawn()
    store.markDrawn()
    expect(store.diffRevision).toBe(before + 2)
  })

  it('is whether a tree shows its unchanged rows too', () => {
    const { typed: store } = openComparison()
    store.showAllStructure(true)
    expect(store.structureShowAll).toBe(true)
    store.showAllStructure(false)
    expect(store.structureShowAll).toBe(false)
  })

  it('asks the text viewer for the next or the previous change, anew each time', () => {
    const { typed: store } = openComparison()
    expect(store.changeStep).toBeNull()
    store.stepChange(1)
    const first = store.changeStep
    store.stepChange(1)
    expect(store.changeStep).toEqual({ delta: 1 })
    expect(store.changeStep).not.toBe(first)
    store.stepChange(-1)
    expect(store.changeStep).toEqual({ delta: -1 })
  })

  it('is a way of showing the comparison turned on or off', () => {
    const { typed: store } = openComparison()
    store.setViewOption('renderSideBySide', false)
    store.setViewOption('diagramFocus', false)
    store.setViewOption('ignoreTrimWhitespace', true)
    store.setViewOption('semanticView', true)
    expect([
      store.renderSideBySide,
      store.diagramFocus,
      store.ignoreTrimWhitespace,
      store.semanticView
    ]).toEqual([false, false, true, true])
  })
})
