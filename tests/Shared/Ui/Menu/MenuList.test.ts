import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import MenuList from '../../../../src/Shared/Ui/Menu/MenuList.vue'
import type { MenuRow } from '../../../../src/Shared/Ui/Menu/MenuRow'
import { mountComponent } from '../mountComponent'

const SAVE: MenuRow = { label: 'Save', keys: '⌘S', action: 'save' }
const EXPORT: MenuRow = {
  label: 'Export',
  items: [
    { label: 'As image', action: 'exportImage' },
    { label: 'Reload', devOnly: true }
  ]
}
const ROWS: readonly MenuRow[] = [
  SAVE,
  { sep: true },
  { label: 'Version 1.0', info: true },
  EXPORT,
  { label: 'Close', action: 'close' },
  { label: 'Dev tools', action: 'devTools', devOnly: true }
]

const labelsOf = (menu: Element): string[] =>
  [...menu.querySelectorAll(':scope > .item, :scope > .submenu > .item')].map((row) =>
    row.textContent.trim()
  )

const plainRows = (menu: Element): HTMLElement[] =>
  [...menu.querySelectorAll(':scope > button.item')].filter((row) => row instanceof HTMLElement)

describe('MenuList', () => {
  it('draws rows, separators and plain lines, and hides what is only for development', () => {
    const mounted = mountComponent(MenuList, { items: ROWS })
    const menu = mounted.find('.dropdown')
    expect(labelsOf(menu)).toEqual(['Save⌘S', 'Version 1.0', 'Export', 'Close'])
    expect(menu.querySelectorAll(':scope > .sep')).toHaveLength(1)
    expect(menu.querySelector('.info')?.textContent).toBe('Version 1.0')
    expect(menu.querySelectorAll('kbd')).toHaveLength(1)
    expect(menu.classList.contains('flyout')).toBe(false)
  })

  it('names each part for assistive tech', () => {
    const mounted = mountComponent(MenuList, { items: ROWS })
    const menu = mounted.find('.dropdown')
    expect(menu.getAttribute('role')).toBe('menu')
    expect(menu.querySelector(':scope > .sep')?.getAttribute('role')).toBe('separator')
    expect(menu.querySelector(':scope > .submenu')?.getAttribute('role')).toBe('none')
  })

  it('shows the rows for development in an unpackaged app', () => {
    const mounted = mountComponent(MenuList, { items: ROWS, isPackaged: false })
    expect(labelsOf(mounted.find('.dropdown'))).toContain('Dev tools')
  })

  it('hands a picked row to the parent', () => {
    const mounted = mountComponent(MenuList, { items: ROWS })
    plainRows(mounted.find('.dropdown'))[0]?.click()
    expect(mounted.emissions('pick')).toEqual([[SAVE]])
  })

  it('opens a submenu on hover or click, and closes it on a second click or a plain row', async () => {
    const mounted = mountComponent(MenuList, { items: ROWS })
    const submenu = mounted.find('.submenu')
    const opener = mounted.find('.submenu > button.item')
    submenu.dispatchEvent(new MouseEvent('mouseenter'))
    await nextTick()
    expect(opener.getAttribute('aria-expanded')).toBe('true')
    expect(labelsOf(mounted.find('.dropdown.flyout'))).toEqual(['As image'])
    opener.click()
    await nextTick()
    expect(opener.getAttribute('aria-expanded')).toBe('false')
    expect(mounted.findAll('.flyout')).toEqual([])
    opener.click()
    await nextTick()
    expect(mounted.findAll('.flyout')).toHaveLength(1)
    plainRows(mounted.find('.dropdown'))[1]?.dispatchEvent(new MouseEvent('mouseenter'))
    await nextTick()
    expect(mounted.findAll('.flyout')).toEqual([])
  })

  it('passes a pick in a submenu up as its own', async () => {
    const mounted = mountComponent(MenuList, { items: ROWS })
    mounted.find('.submenu > button.item').click()
    await nextTick()
    mounted.find('.flyout button.item').click()
    expect(mounted.emissions('pick')).toEqual([[EXPORT.items?.[0]]])
  })
})
