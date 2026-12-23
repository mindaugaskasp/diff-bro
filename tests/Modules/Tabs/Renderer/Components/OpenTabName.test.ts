import { describe, expect, it } from 'vitest'
import OpenTabName from '../../../../../src/Modules/Tabs/Renderer/Components/OpenTabName.vue'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'
import { pairOf, tabsStoreOver } from './tabsStoreOver'

describe('OpenTabName', () => {
  it('says the open tab’s whole name, and follows the tab in front', async () => {
    const desk = tabsStoreOver()
    const first = String(desk.store.open(pairOf('a.txt', 'b.txt')))
    desk.store.open(pairOf('c.txt', 'd.txt'))
    desk.live.snapshot = pairOf('c.txt', 'd.txt')
    const shown = mountComponent(OpenTabName, { store: desk.store })
    expect(shown.find('.open-tab-name').textContent).toBe('c.txt ↔ d.txt')
    expect(shown.find('.open-tab-name').dataset['tip']).toBe('c.txt ↔ d.txt')
    desk.store.activate(first)
    await shown.settle()
    expect(shown.find('.open-tab-name').textContent).toBe('a.txt ↔ b.txt')
  })

  it('says nothing with no tab open', () => {
    const shown = mountComponent(OpenTabName, { store: tabsStoreOver().store })
    expect(shown.find('.open-tab-name').textContent).toBe('')
  })
})
