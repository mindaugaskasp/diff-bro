import { describe, expect, it } from 'vitest'
import SidebarEdge from '../../../../../src/Modules/Settings/Renderer/Components/SidebarEdge.vue'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'

describe('SidebarEdge', () => {
  it('is a grip on the seam, and nothing that hides or shows the sidebar', () => {
    const edge = mountComponent(SidebarEdge, {})
    expect(edge.find('.usb-grip').getAttribute('role')).toBe('separator')
    expect(edge.find('.usb-grip').getAttribute('aria-label')).toBe('Drag to resize the sidebar')
    expect(edge.findAll('button')).toHaveLength(0)
  })

  it('asks to resize the sidebar when its grip is pressed', () => {
    const edge = mountComponent(SidebarEdge, {})
    const press = new PointerEvent('pointerdown')
    edge.find('.usb-grip').dispatchEvent(press)
    expect(edge.emissions('resize')).toEqual([[press]])
  })
})
