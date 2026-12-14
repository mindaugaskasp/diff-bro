import { describe, expect, it } from 'vitest'
import TabCloseDialog from '../../../../../src/Modules/Tabs/Renderer/Components/TabCloseDialog.vue'
import { UNTITLED } from '../../../../../src/Modules/Tabs/Domain/Name/untitled'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'
import { type TabsDesk, pairOf, tabsStoreOver } from './tabsStoreOver'

const buttonNamed = (name: string): HTMLElement => {
  const found = [...document.querySelectorAll('button')].find(
    (button) => button.textContent.trim() === name
  )
  if (!found) throw new Error(`no button named ${name}`)
  return found
}

const titleShown = (): string => document.querySelector('.dialog-header h3')?.textContent ?? ''

// Three tabs: two unsaved comparisons and a saved one, asked to close all at once.
function threeClosing(): TabsDesk {
  const desk = tabsStoreOver()
  desk.store.open(pairOf('a.txt', 'b.txt'))
  desk.store.open(pairOf('c.txt', 'd.txt'))
  desk.store.open(pairOf('e.txt', 'f.txt'), { diffSaved: true })
  desk.live.isSaved = true
  desk.store.requestCloseMany(desk.store.tabs.map((tab) => tab.id))
  return desk
}

describe('TabCloseDialog', () => {
  it('asks about one unsaved comparison by its name', () => {
    const { store } = tabsStoreOver()
    const id = String(store.open(pairOf('a.txt', 'b.txt')))
    store.requestClose(id)
    const dialog = mountComponent(TabCloseDialog, { store })
    expect(titleShown()).toBe('Close comparison?')
    expect(dialog.find('.dialog-note').textContent).toBe(
      '“a.txt ↔ b.txt” hasn’t been saved. Closing it discards the comparison.'
    )
    expect(dialog.findAll('.risk-list')).toHaveLength(0)
    buttonNamed('Close it').click()
    expect([store.pendingClose, store.tabs.map((tab) => tab.title)]).toEqual([null, [UNTITLED]])
  })

  it('asks about one snippet with unsaved changes, and keeps it open when asked', () => {
    const { store } = tabsStoreOver()
    const id = String(store.openSnippet({ id: null }, 'notes'))
    store.setSnippetMeta(id, { dirty: true, title: 'notes' })
    store.requestClose(id)
    mountComponent(TabCloseDialog, { store })
    expect(titleShown()).toBe('Close snippet?')
    buttonNamed('Keep it open').click()
    expect([store.pendingClose, store.tabs.map((tab) => tab.id)]).toEqual([null, [id]])
  })

  it('asks once about a set, counting all and naming the unsaved ones', () => {
    const { store } = threeClosing()
    const dialog = mountComponent(TabCloseDialog, { store })
    expect(titleShown()).toBe('Close comparisons?')
    expect(dialog.find('.dialog-note').textContent).toBe(
      'Closing 3 comparisons. 2 of them haven’t been saved, and closing discards them.'
    )
    expect(dialog.findAll('.risk-list li').map((row) => row.textContent)).toEqual([
      'a.txt ↔ b.txt',
      'c.txt ↔ d.txt'
    ])
    buttonNamed('Keep them open').click()
    expect(store.tabs).toHaveLength(3)
  })

  it('closes the whole set once the reader agrees', () => {
    const { store } = threeClosing()
    mountComponent(TabCloseDialog, { store })
    buttonNamed('Close them').click()
    expect([store.pendingClose, store.tabs.map((tab) => tab.title)]).toEqual([null, [UNTITLED]])
  })

  it('treats Escape as keeping the tabs open', () => {
    const { store } = threeClosing()
    mountComponent(TabCloseDialog, { store })
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect([store.pendingClose, store.tabs.length]).toEqual([null, 3])
  })
})
