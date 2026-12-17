import { describe, expect, it } from 'vitest'
import TabContextMenu from '../../../../../src/Modules/Tabs/Renderer/Components/TabContextMenu.vue'
import { tabMenuItems } from '../../../../../src/Modules/Tabs/Domain/Menu/tabMenuItems'
import { type Mounted, type PropsOf, mountComponent } from '../../../../Shared/Ui/mountComponent'

const TABS = [{ id: 'one' }, { id: 'two' }]

type Menu = Mounted<PropsOf<typeof TabContextMenu>>

const openOver = (anchorId: string, cursor = -1): Menu =>
  mountComponent(TabContextMenu, {
    place: { x: 40, y: 12 },
    items: tabMenuItems(TABS, anchorId),
    cursor
  })

const rowNamed = (menu: Menu, name: string): HTMLElement => {
  const found = menu.findAll('button.ctx-item').find((row) => row.textContent.trim() === name)
  if (!found) throw new Error(`no row named ${name}`)
  return found
}

const namesOf = (menu: Menu): string[] =>
  menu.findAll('button.ctx-item').map((row) => row.textContent.trim())

describe('TabContextMenu', () => {
  it('lists every action where it was asked for, ruled off before Close All, and takes the focus', () => {
    const menu = openOver('one')
    const panel = menu.find('.ctx')
    expect([panel.style.left, panel.style.top]).toEqual(['40px', '12px'])
    expect(namesOf(menu)).toEqual([
      'Close',
      'Close Others',
      'Close to the Left',
      'Close to the Right',
      'Close All'
    ])
    expect(menu.findAll('.ctx-sep')).toHaveLength(1)
    expect(document.activeElement).toBe(panel)
  })

  it('turns off what would close nothing, and marks Close All as the one that loses most', () => {
    const menu = openOver('one')
    expect(menu.findAll('button.ctx-item').map((row) => row.hasAttribute('disabled'))).toEqual([
      false,
      false,
      true,
      false,
      false
    ])
    expect(menu.findAll('.ctx-item.danger').map((row) => row.textContent.trim())).toEqual([
      'Close All'
    ])
  })

  it('lights the row under the cursor, and follows it', async () => {
    const menu = openOver('two', 0)
    expect(menu.findAll('.hot').map((row) => row.textContent.trim())).toEqual(['Close'])
    await menu.setProps({ cursor: 1 })
    expect(menu.findAll('.hot').map((row) => row.textContent.trim())).toEqual(['Close Others'])
  })

  it('asks for the action picked, and for the row the pointer is over', () => {
    const menu = openOver('two')
    rowNamed(menu, 'Close to the Left').click()
    rowNamed(menu, 'Close All').dispatchEvent(new MouseEvent('mousemove'))
    expect(menu.emissions('pick')).toEqual([['close-left']])
    expect(menu.emissions('hover')).toEqual([[5]])
  })

  it('hands every key pressed in it to its owner', () => {
    const menu = openOver('one')
    const pressed = new KeyboardEvent('keydown', { key: 'ArrowDown' })
    menu.find('.ctx').dispatchEvent(pressed)
    expect(menu.emissions('key')).toEqual([[pressed]])
  })

  it('closes on a press or a right click outside it, and on neither inside it', () => {
    const menu = openOver('one')
    menu.find('.ctx').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    menu.find('.ctx').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true }))
    expect(menu.emissions('close')).toEqual([])
    menu.find('.ctx-backdrop').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    const outside = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
    menu.find('.ctx-backdrop').dispatchEvent(outside)
    expect(menu.emissions('close')).toEqual([[], []])
    expect(outside.defaultPrevented).toBe(true)
  })

  it('shows a row with no words as blank', () => {
    const menu = mountComponent(TabContextMenu, {
      place: { x: 0, y: 0 },
      items: [{ action: 'close', isEnabled: true }],
      cursor: -1
    })
    expect(namesOf(menu)).toEqual([''])
  })
})
