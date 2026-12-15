import { describe, expect, it, vi } from 'vitest'
import ActionMenu from '../../../../src/Shared/Ui/Menu/ActionMenu.vue'
import type { MenuAction } from '../../../../src/Shared/Ui/Menu/MenuAction'
import { mountComponent } from '../mountComponent'

const CHOICES: readonly MenuAction[] = [
  { action: 'rename', label: 'Rename', icon: 'edit', disabled: true },
  { action: 'copy', label: 'Copy', icon: 'copy', keys: '⌘C' },
  { action: 'delete', label: 'Delete', icon: 'trash' }
]

const ALL_OFF: readonly MenuAction[] = CHOICES.map((choice) => ({ ...choice, disabled: true }))

type Mounted = ReturnType<typeof mountComponent<typeof ActionMenu>>

function menuOf(items: readonly MenuAction[], triggerClass?: string): Mounted {
  const props =
    triggerClass === undefined
      ? { label: 'Actions', items }
      : { label: 'Actions', items, triggerClass }
  return mountComponent(ActionMenu, props)
}

async function openMenu(mounted: Mounted): Promise<HTMLElement> {
  mounted.find('button[aria-haspopup]').click()
  await mounted.settle()
  return mounted.find('.ctx')
}

describe('ActionMenu', () => {
  it('draws a closed, named trigger of the row-button kind', () => {
    const trigger = menuOf(CHOICES).find('button[aria-haspopup]')
    expect(trigger.className).toBe('row-btn')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(trigger.getAttribute('aria-label')).toBe('Actions')
    expect(trigger.dataset['tip']).toBe('Actions')
    expect(document.body.querySelector('.ctx')).toBeNull()
  })

  it('takes the trigger class it is given', () => {
    expect(menuOf(CHOICES, 'btn').find('button[aria-haspopup]').className).toBe('btn')
  })

  it('opens under its trigger with the first choice that can be taken in focus', async () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      DOMRect.fromRect({ x: 300, y: 40, width: 30, height: 20 })
    )
    const mounted = menuOf(CHOICES)
    const menu = await openMenu(mounted)
    vi.restoreAllMocks()
    expect(menu.style.left).toBe('98px')
    expect(menu.style.top).toBe('64px')
    expect(mounted.find('button[aria-haspopup]').getAttribute('aria-expanded')).toBe('true')
    expect(document.activeElement?.textContent).toContain('Copy')
    const labels = [...menu.querySelectorAll('.ctx-item')].map((row) => row.textContent)
    expect(labels).toEqual(['Rename', 'Copy⌘C', 'Delete'])
  })

  it('keeps a menu by the window’s left edge, and focuses the menu when nothing can be taken', async () => {
    const mounted = menuOf(ALL_OFF)
    const menu = await openMenu(mounted)
    expect(menu.style.left).toBe('8px')
    expect(document.activeElement).toBe(menu)
  })

  it('hands the choice picked to the parent and closes', async () => {
    const mounted = menuOf(CHOICES)
    const menu = await openMenu(mounted)
    menu.querySelectorAll('button')[2]?.click()
    await mounted.settle()
    expect(mounted.emissions('pick')).toEqual([['delete']])
    expect(document.body.querySelector('.ctx')).toBeNull()
  })

  it('closes on a second press of its trigger, on Escape and on a press outside, never inside', async () => {
    const mounted = menuOf(CHOICES)
    await openMenu(mounted)
    mounted.find('button[aria-haspopup]').click()
    await mounted.settle()
    expect(document.body.querySelector('.ctx')).toBeNull()
    const menu = await openMenu(mounted)
    menu.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await mounted.settle()
    expect(document.body.querySelector('.ctx')).toBe(menu)
    menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await mounted.settle()
    expect(document.body.querySelector('.ctx')).toBeNull()
    await openMenu(mounted)
    mounted.find('.ctx-backdrop').dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await mounted.settle()
    expect(document.body.querySelector('.ctx')).toBeNull()
    expect(mounted.emissions('pick')).toEqual([])
  })
})
