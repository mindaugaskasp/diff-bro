import { describe, expect, it } from 'vitest'
import SidebarEdge from '../../../../../src/Modules/Settings/Renderer/Components/SidebarEdge.vue'
import { MOD } from '../../../../../src/Shared/Ui/Keyboard/mod'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'
import { settingsStoreOver } from './settingsStoreOver'

describe('SidebarEdge', () => {
  it('offers a grip and a handle that hides an open sidebar', () => {
    const { store } = settingsStoreOver()
    const edge = mountComponent(SidebarEdge, { store })
    const hider = edge.find('button.sidebar-handle')
    expect(hider.getAttribute('aria-label')).toBe('Hide the sidebar')
    expect(hider.dataset['tip']).toBe(`Hide the sidebar (${MOD}+B)`)
    expect(edge.findAll('.sidebar-strip')).toHaveLength(0)
    hider.click()
    expect(store.sidebarCollapsed).toBe(true)
  })

  it('asks to widen the sidebar when its grip is pressed', () => {
    const { store } = settingsStoreOver()
    const edge = mountComponent(SidebarEdge, { store, isCollapsed: false })
    const press = new PointerEvent('pointerdown')
    edge.find('.usb-grip').dispatchEvent(press)
    expect(edge.emissions('resize')).toEqual([[press]])
  })

  it('offers only a strip that shows a collapsed sidebar again', async () => {
    const { store } = settingsStoreOver({ sidebarCollapsed: true })
    const edge = mountComponent(SidebarEdge, { store, isCollapsed: true })
    expect(edge.findAll('.usb-grip')).toHaveLength(0)
    const pill = edge.find('.sidebar-strip button.strip-pill')
    expect(pill.getAttribute('aria-label')).toBe('Show the sidebar')
    expect(pill.dataset['tip']).toBe(`Show the sidebar (${MOD}+B)`)
    pill.click()
    expect(store.sidebarCollapsed).toBe(false)
    await edge.setProps({ isCollapsed: false })
    expect(edge.findAll('.usb-grip')).toHaveLength(1)
  })
})
