import { describe, expect, it } from 'vitest'
import DiffViewer from '../../../../../src/Modules/Comparison/Renderer/Components/DiffViewer.vue'
import { fileAt } from '../../../../Characterisation/Comparison/storeSubject'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'
import { openDesk } from './viewerDesk'

const CHANGE = {
  originalStartLineNumber: 1,
  originalEndLineNumber: 1,
  modifiedStartLineNumber: 1,
  modifiedEndLineNumber: 2
}

describe('DiffViewer', () => {
  it('opens the editor on both texts, in the view the comparison asks for', () => {
    const { desk, store, editors } = openDesk()
    store.receive('left', fileAt('a.txt', 'one'))
    store.receive('right', fileAt('b.txt', 'two'))
    mountComponent(DiffViewer, { desk })
    expect(editors.views).toEqual([{ isSideBySide: true, shouldIgnoreTrimWhitespace: false }])
    expect(editors.shown).toEqual([
      [
        { text: 'one', language: 'plaintext' },
        { text: 'two', language: 'plaintext' }
      ]
    ])
  })

  it('shows nothing in the editor until both sides are there, then shows them', async () => {
    const { desk, store, editors } = openDesk()
    const viewer = mountComponent(DiffViewer, { desk })
    expect(editors.shown).toEqual([])
    store.receive('left', fileAt('a.txt', 'one'))
    store.receive('right', fileAt('b.txt', 'two'))
    await viewer.settle()
    expect(editors.shown).toHaveLength(1)
  })

  it('counts the lines the editor reports changed, once it has compared', async () => {
    const { desk, store, editors } = openDesk()
    store.receive('left', fileAt('a.txt', 'one'))
    store.receive('right', fileAt('b.txt', 'two\nthree'))
    const viewer = mountComponent(DiffViewer, { desk })
    const before = store.diffRevision
    editors.report(null)
    expect([store.stats, store.diffRevision]).toEqual([null, before])
    editors.report([CHANGE])
    await viewer.settle()
    expect(store.diffRevision).toBe(before + 1)
    expect(viewer.find('.status-band').textContent.replaceAll(/\s+/g, ' ').trim()).toBe(
      'Lines 2 added · 1 removed'
    )
  })

  it('says identical sides are identical, with no count', async () => {
    const { desk, store, editors } = openDesk()
    store.receive('left', fileAt('a.txt', 'same'))
    store.receive('right', fileAt('b.txt', 'same'))
    const viewer = mountComponent(DiffViewer, { desk })
    editors.report([])
    await viewer.settle()
    expect(viewer.find('.identical-row').textContent).toContain('No differences')
    expect(viewer.root.querySelector('.status-band')).toBeNull()
  })

  it('tells the editor when it is hidden behind another tab and shown again', async () => {
    const { desk, editors } = openDesk()
    const viewer = mountComponent(DiffViewer, { desk })
    await viewer.setProps({ isShown: false })
    await viewer.setProps({ isShown: true })
    expect(editors.visibility).toEqual([false, true])
  })

  it('follows a change of view, and lets the editor go when closed', async () => {
    const { desk, store, editors } = openDesk()
    const viewer = mountComponent(DiffViewer, { desk })
    store.setViewOption('renderSideBySide', false)
    await viewer.settle()
    expect(editors.views.at(-1)).toEqual({ isSideBySide: false, shouldIgnoreTrimWhitespace: false })
    viewer.unmount()
    expect(editors.disposalCount()).toBe(1)
  })

  it('shows a side that holds no text as empty', () => {
    const { desk, store, editors } = openDesk()
    store.receive('left', { name: 'a.txt', path: '/a.txt', content: 42 })
    store.receive('right', fileAt('b.txt', 'two'))
    mountComponent(DiffViewer, { desk })
    expect(editors.shown[0]?.[0].text).toBe('')
  })
})
