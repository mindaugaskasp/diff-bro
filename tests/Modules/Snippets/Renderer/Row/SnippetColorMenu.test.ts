import { describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import SnippetColorMenu from '../../../../../src/Modules/Snippets/Renderer/Row/SnippetColorMenu.vue'
import { type Mounted, type PropsOf, mountComponent } from '../../../../Shared/Ui/mountComponent'
import { type TagWorld, openTagWorld } from '../Tag/tagWorld'

type Props = PropsOf<typeof SnippetColorMenu>

const KEPT = {
  entries: [
    { id: 'teal-row', name: 'Painted', tags: [], color: 'teal' },
    { id: 'secret-row', name: 'Hidden', tags: [], secret: true }
  ]
}

interface Opened {
  readonly world: TagWorld
  readonly menu: Mounted<Props>
}

function openMenu(id: string, place = { x: 40, y: 60 }): Opened {
  const world = openTagWorld(KEPT)
  const anchor = { id, ...place }
  const menu = mountComponent(
    SnippetColorMenu,
    { store: world.store, anchor },
    { pinia: world.pinia }
  )
  return { world, menu }
}

const swatch = (menu: Mounted<Props>, color: string): HTMLElement =>
  menu.find(`[data-color="${color}"]`)
const secretItem = (menu: Mounted<Props>): HTMLElement => menu.find('[role="menuitemcheckbox"]')
const hot = (menu: Mounted<Props>): (string | undefined)[] =>
  menu.findAll('.hot').map((target) => target.dataset['color'] ?? 'secret')
const rowOf = (world: TagWorld, id: string): Readonly<Record<string, unknown>> =>
  world.store.entries.find((entry) => entry.id === id) ?? {}

function press(menu: Mounted<Props>, key: string): void {
  menu.find('.rcm').dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }))
}

describe('SnippetColorMenu', () => {
  it('opens on the row’s colour, checked, ticked and under the cursor', () => {
    const { menu } = openMenu('teal-row')
    const checked = menu.findAll('[aria-checked="true"]').map((target) => target.dataset['color'])
    expect(checked).toEqual(['teal'])
    expect(swatch(menu, 'teal').querySelector('.rcm-tick')).not.toBeNull()
    expect(menu.root.querySelectorAll('.rcm-tick')).toHaveLength(1)
    expect(hot(menu)).toEqual(['teal'])
    expect(swatch(menu, 'rose').getAttribute('aria-label')).toBe('Rose')
    expect(swatch(menu, 'rose').style.getPropertyValue('--snip-color')).toBe('#e9687e')
  })

  it('opens on No colour for a row with none', () => {
    const { menu } = openMenu('secret-row')
    expect(swatch(menu, 'none').getAttribute('aria-checked')).toBe('true')
    expect(swatch(menu, 'none').querySelector('.rcm-tick')).not.toBeNull()
    expect(hot(menu)).toEqual(['none'])
  })

  it('paints the row with a picked colour, and closes', () => {
    const { world, menu } = openMenu('teal-row')
    swatch(menu, 'violet').click()
    expect(rowOf(world, 'teal-row')['color']).toBe('violet')
    expect(world.savesCount()).toBe(1)
    expect(menu.emissions('close')).toEqual([[]])
  })

  it('clears the colour when the row’s own is picked again', () => {
    const { world, menu } = openMenu('teal-row')
    swatch(menu, 'teal').click()
    expect(rowOf(world, 'teal-row')).not.toHaveProperty('color')
  })

  it('clears the colour from No colour, and closes', () => {
    const { world, menu } = openMenu('teal-row')
    swatch(menu, 'none').click()
    expect(rowOf(world, 'teal-row')).not.toHaveProperty('color')
    expect(menu.emissions('close')).toEqual([[]])
  })

  it('marks a plain row secret, and closes', async () => {
    const { world, menu } = openMenu('teal-row')
    expect(secretItem(menu).getAttribute('aria-checked')).toBe('false')
    expect(secretItem(menu).querySelectorAll('svg')).toHaveLength(1)
    secretItem(menu).click()
    await vi.waitFor(() => {
      expect(rowOf(world, 'teal-row')['secret']).toBe(true)
    })
    expect(menu.emissions('close')).toEqual([[]])
  })

  it('shows a secret row checked, and unmasks it', async () => {
    const { world, menu } = openMenu('secret-row')
    expect(secretItem(menu).getAttribute('aria-checked')).toBe('true')
    expect(secretItem(menu).querySelectorAll('svg')).toHaveLength(2)
    secretItem(menu).click()
    await vi.waitFor(() => {
      expect(rowOf(world, 'secret-row')['secret']).toBe(false)
    })
  })

  it('moves the cursor to whatever the pointer is over', async () => {
    const { menu } = openMenu('teal-row')
    const moves: [HTMLElement, string][] = [
      [swatch(menu, 'rose'), 'rose'],
      [swatch(menu, 'none'), 'none'],
      [secretItem(menu), 'secret']
    ]
    for (const [target, expected] of moves) {
      target.dispatchEvent(new MouseEvent('mousemove'))
      await nextTick()
      expect(hot(menu)).toEqual([expected])
    }
  })

  it('works from the keyboard: End then Enter toggles Secret, Escape closes', async () => {
    const { world, menu } = openMenu('teal-row')
    press(menu, 'End')
    press(menu, 'Enter')
    await vi.waitFor(() => {
      expect(rowOf(world, 'teal-row')['secret']).toBe(true)
    })
    press(menu, 'Escape')
    expect(menu.emissions('close')).toEqual([[], []])
  })

  it('closes on a press or a right-click outside, never on one inside', () => {
    const { menu } = openMenu('teal-row')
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
    const { menu } = openMenu('teal-row', { x: window.innerWidth + 500, y: 60 })
    await nextTick()
    const panel = menu.find('.rcm')
    expect(document.activeElement).toBe(panel)
    expect(panel.style.left).toBe(`${(window.innerWidth - 4).toString()}px`)
    expect(panel.style.top).toBe('60px')
  })

  it('offers every colour and none checked for a row that is gone', () => {
    const { world, menu } = openMenu('gone')
    expect(swatch(menu, 'none').getAttribute('aria-checked')).toBe('true')
    swatch(menu, 'rose').click()
    expect(world.savesCount()).toBe(0)
    expect(menu.emissions('close')).toEqual([[]])
  })
})
