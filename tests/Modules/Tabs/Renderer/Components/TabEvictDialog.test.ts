import { describe, expect, it } from 'vitest'
import TabEvictDialog from '../../../../../src/Modules/Tabs/Renderer/Components/TabEvictDialog.vue'
import { MAX_TABS } from '../../../../../src/Modules/Tabs/Domain/Capacity/maxTabs'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'
import { type TabsDesk, pairOf, tabsStoreOver } from './tabsStoreOver'

const buttonNamed = (name: string): HTMLElement => {
  const found = [...document.querySelectorAll('button')].find(
    (button) => button.textContent.trim() === name
  )
  if (!found) throw new Error(`no button named ${name}`)
  return found
}

// A full strip, and one more comparison waiting on the oldest to close.
function fullStrip(): TabsDesk {
  const desk = tabsStoreOver(true)
  for (let index = 0; index < MAX_TABS; index += 1) {
    desk.store.open(pairOf(`a${String(index)}.txt`, `b${String(index)}.txt`))
  }
  desk.store.open(pairOf('new.txt', 'new2.txt'))
  return desk
}

describe('TabEvictDialog', () => {
  it('names the tab that would close to make room', () => {
    const { store } = fullStrip()
    const dialog = mountComponent(TabEvictDialog, { store })
    expect(dialog.find('.dialog-note').textContent).toContain('“a0.txt ↔ b0.txt”')
    expect(dialog.findAll('button.dialog-close')).toHaveLength(1)
  })

  it('closes it and opens the new comparison once the reader agrees', () => {
    const { store } = fullStrip()
    mountComponent(TabEvictDialog, { store })
    buttonNamed('Close it and open').click()
    expect(store.pendingEvict).toBeNull()
    expect(store.tabs.map((tab) => tab.title)).toContain('new.txt ↔ new2.txt')
  })

  it('keeps the tab open when the reader says so', () => {
    const { store } = fullStrip()
    mountComponent(TabEvictDialog, { store })
    buttonNamed('Keep it open').click()
    expect(store.pendingEvict).toBeNull()
    expect(store.tabs.map((tab) => tab.title)).toContain('a0.txt ↔ b0.txt')
  })

  it('treats Escape as keeping it open', () => {
    const { store } = fullStrip()
    mountComponent(TabEvictDialog, { store })
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(store.pendingEvict).toBeNull()
  })
})
