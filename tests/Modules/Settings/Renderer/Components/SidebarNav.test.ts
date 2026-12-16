import { describe, expect, it } from 'vitest'
import SidebarNav from '../../../../../src/Modules/Settings/Renderer/Components/SidebarNav.vue'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'
import { settingsStoreOver } from './settingsStoreOver'

const placeButton = (id: string): HTMLElement => {
  const found = document.querySelector(`.seg-opt[data-value="${id}"]`)
  if (!(found instanceof HTMLElement)) throw new Error(`no place ${id}`)
  return found
}

const press = (key: string): void => {
  document
    .querySelector('nav.sidebar-nav')
    ?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
}

describe('SidebarNav', () => {
  it('names the five places in order, counting what waits in one', () => {
    const { store } = settingsStoreOver()
    const nav = mountComponent(SidebarNav, { store, waiting: { snippets: 2, diffs: 0 } })
    expect(nav.findAll('.seg-opt').map((place) => place.getAttribute('aria-label'))).toEqual([
      'Home',
      'Diffs',
      'Snippets, 2 from Claude',
      'Tools',
      'Keys'
    ])
    expect(nav.findAll('.seg-badge').map((badge) => badge.textContent)).toEqual(['2'])
  })

  it('says the name of the open place beside its icon, and of no other', () => {
    const { store } = settingsStoreOver()
    const nav = mountComponent(SidebarNav, { store, waiting: {} })
    const named = nav.findAll('.seg-opt .seg-name')
    expect(named).toHaveLength(1)
    expect(named[0]?.closest('.seg-opt')?.getAttribute('aria-pressed')).toBe('true')
  })

  it('opens the place clicked', async () => {
    const { store } = settingsStoreOver()
    const nav = mountComponent(SidebarNav, { store, waiting: {} })
    placeButton('tools').click()
    await nav.settle()
    expect(store.sidebarPanel).toBe('tools')
    expect(placeButton('tools').getAttribute('aria-pressed')).toBe('true')
  })

  it('moves to the next place with an arrow and focuses it, wrapping at the end', async () => {
    const { store } = settingsStoreOver({ sidebarPanel: 'keys' })
    const nav = mountComponent(SidebarNav, { store, waiting: {} })
    press('ArrowRight')
    await nav.settle()
    expect(store.sidebarPanel).toBe('home')
    expect(document.activeElement).toBe(placeButton('home'))
    press('End')
    await nav.settle()
    expect(store.sidebarPanel).toBe('keys')
  })

  it('leaves the place alone for a key that moves nowhere', async () => {
    const { store } = settingsStoreOver({ sidebarPanel: 'diffs' })
    const nav = mountComponent(SidebarNav, { store, waiting: {} })
    press('a')
    await nav.settle()
    expect(store.sidebarPanel).toBe('diffs')
  })

  it('focuses nothing when it is taken down before the place shows', async () => {
    const { store } = settingsStoreOver({ sidebarPanel: 'home' })
    const nav = mountComponent(SidebarNav, { store, waiting: {} })
    press('ArrowRight')
    nav.unmount()
    await nav.settle()
    expect(store.sidebarPanel).toBe('diffs')
    expect(document.activeElement).toBe(document.body)
  })
})
