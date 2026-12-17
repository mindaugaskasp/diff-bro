import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import RowMenu from '../../../../src/Shared/Ui/Menu/RowMenu.vue'
import type { RowMenuEntry } from '../../../../src/Shared/Ui/Menu/RowMenuEntry'
import { type Mounted, type PropsOf, mountComponent } from '../mountComponent'

type Shown = Mounted<PropsOf<typeof RowMenu>>

const ENTRIES: readonly RowMenuEntry[] = [
  { kind: 'action', action: 'copy', label: 'Copy', icon: 'copy' },
  { kind: 'action', action: 'share', label: 'Share…', icon: 'send', isDisabled: true },
  { kind: 'separator' },
  {
    kind: 'swatches',
    action: 'color',
    label: 'Colour',
    choices: [
      { id: 'rose', label: 'Rose', hex: '#e9687e', isChecked: true },
      { id: 'none', label: 'No colour', hex: null, isChecked: false }
    ]
  },
  {
    kind: 'action',
    action: 'secret',
    label: 'Secret',
    icon: 'lock',
    tip: 'Masked',
    isChecked: true
  },
  { kind: 'action', action: 'plain', label: 'Plain', icon: 'lock', isChecked: false },
  { kind: 'separator' },
  { kind: 'action', action: 'delete', label: 'Delete…', icon: 'trash', isDanger: true }
]

const openMenu = (anchor = { x: 40, y: 60 }): Shown =>
  mountComponent(RowMenu, { label: 'Row actions', anchor, entries: ENTRIES })

const line = (menu: Shown, action: string): HTMLElement => menu.find(`[data-action="${action}"]`)
const swatch = (menu: Shown, id: string): HTMLElement => menu.find(`[data-color="${id}"]`)
const hot = (menu: Shown): (string | undefined)[] =>
  menu.findAll('.hot').map((target) => target.dataset['action'] ?? target.dataset['color'])

function press(menu: Shown, key: string): void {
  menu.find('.rcm').dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }))
}

describe('RowMenu drawing', () => {
  it('lists each action in words with its icon, and rules between the groups', () => {
    const menu = openMenu()
    expect(menu.find('.rcm').getAttribute('aria-label')).toBe('Row actions')
    expect(menu.findAll('.ctx-label').map((label) => label.textContent)).toEqual([
      'Copy',
      'Share…',
      'Secret',
      'Plain',
      'Delete…'
    ])
    expect(menu.findAll('[role="separator"]')).toHaveLength(2)
    expect(line(menu, 'copy').getAttribute('role')).toBe('menuitem')
    expect(line(menu, 'copy').querySelectorAll('svg')).toHaveLength(1)
    expect(line(menu, 'share').hasAttribute('disabled')).toBe(true)
    expect(line(menu, 'delete').classList.contains('rcm-danger')).toBe(true)
    expect(line(menu, 'copy').classList.contains('rcm-danger')).toBe(false)
  })

  it('draws a checked line as a ticked checkbox with its tip', () => {
    const menu = openMenu()
    expect(line(menu, 'secret').getAttribute('role')).toBe('menuitemcheckbox')
    expect(line(menu, 'secret').getAttribute('aria-checked')).toBe('true')
    expect(line(menu, 'secret').dataset['tip']).toBe('Masked')
    expect(line(menu, 'secret').querySelectorAll('svg')).toHaveLength(2)
    expect(line(menu, 'plain').getAttribute('aria-checked')).toBe('false')
    expect(line(menu, 'plain').querySelectorAll('svg')).toHaveLength(1)
    expect(line(menu, 'copy').hasAttribute('aria-checked')).toBe(false)
  })

  it('draws swatches under their heading, the worn one ticked, None as an empty ring', () => {
    const menu = openMenu()
    expect(menu.find('.rcm-hd').textContent).toBe('Colour')
    expect(swatch(menu, 'rose').getAttribute('aria-checked')).toBe('true')
    expect(swatch(menu, 'rose').getAttribute('aria-label')).toBe('Rose')
    expect(swatch(menu, 'rose').style.getPropertyValue('--snip-color')).toBe('#e9687e')
    expect(swatch(menu, 'rose').querySelector('.rcm-tick')).not.toBeNull()
    expect(swatch(menu, 'none').classList.contains('rcm-none')).toBe(true)
    expect(swatch(menu, 'none').getAttribute('style')).toBeNull()
    expect(menu.root.querySelectorAll('.rcm-tick')).toHaveLength(1)
  })
})

describe('RowMenu acting', () => {
  it('says which line was pressed, then closes', () => {
    const menu = openMenu()
    line(menu, 'copy').click()
    swatch(menu, 'none').click()
    expect(menu.emissions('pick')).toEqual([['copy'], ['color:none']])
    expect(menu.emissions('close')).toEqual([[], []])
  })

  it('opens with the cursor on the first line, and moves it to the pointer', async () => {
    const menu = openMenu()
    expect(hot(menu)).toEqual(['copy'])
    for (const target of [swatch(menu, 'none'), line(menu, 'delete')]) {
      target.dispatchEvent(new MouseEvent('mousemove'))
      await nextTick()
    }
    expect(hot(menu)).toEqual(['delete'])
    swatch(menu, 'rose').dispatchEvent(new MouseEvent('mousemove'))
    await nextTick()
    expect(hot(menu)).toEqual(['rose'])
  })

  it('works from the keyboard: End then Enter takes the last line, Escape closes', () => {
    const menu = openMenu()
    press(menu, 'End')
    press(menu, 'Enter')
    expect(menu.emissions('pick')).toEqual([['delete']])
    press(menu, 'Escape')
    expect(menu.emissions('close')).toEqual([[], []])
  })

  it('closes on a press or a right-click outside, never on one inside', () => {
    const menu = openMenu()
    const inside = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
    menu.find('.rcm').dispatchEvent(new Event('pointerdown', { bubbles: true }))
    menu.find('.rcm').dispatchEvent(inside)
    expect(menu.emissions('close')).toEqual([])
    expect(inside.defaultPrevented).toBe(true)
    const outside = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
    menu.find('.rcm-backdrop').dispatchEvent(new Event('pointerdown'))
    menu.find('.rcm-backdrop').dispatchEvent(outside)
    expect(menu.emissions('close')).toEqual([[], []])
    expect(outside.defaultPrevented).toBe(true)
  })

  it('takes focus at the pointer, pulled back inside the window', async () => {
    const menu = openMenu({ x: window.innerWidth + 500, y: 60 })
    await nextTick()
    const panel = menu.find('.rcm')
    expect(document.activeElement).toBe(panel)
    expect(panel.style.left).toBe(`${(window.innerWidth - 4).toString()}px`)
    expect(panel.style.top).toBe('60px')
  })
})
