import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import CommandPalette from '../../../../src/App/RendererProcess/Command/CommandPalette.vue'
import { useSettingsStore } from '../../../../src/App/RendererProcess/Settings/useSettingsStore'
import { useUiStore } from '../../../../src/App/RendererProcess/Window/useUiStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

type Mounted = ReturnType<typeof mountComponent>

const scrolled: Element[] = []

// jsdom has no layout, so a row brought into view is recorded instead.
beforeEach(() => {
  scrolled.length = 0
  Object.defineProperty(Element.prototype, 'scrollIntoView', {
    configurable: true,
    value(this: Element): void {
      scrolled.push(this)
    }
  })
})

afterEach(() => {
  Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
  vi.restoreAllMocks()
})

async function mountPalette(scope: 'all' | 'tools'): Promise<Mounted> {
  const mounted = mountComponent(CommandPalette, {}, { api: { appVersion: '1.0.0' } })
  const shell = useUiStore()
  shell.$patch({ paletteScope: scope, showCommandPalette: true })
  await mounted.settle()
  return mounted
}

describe('the palette and focus', () => {
  it('gives focus back to what held it when it closes', async () => {
    const opener = document.body.appendChild(document.createElement('button'))
    opener.focus()
    const mounted = await mountPalette('all')
    expect(document.activeElement?.classList.contains('cp-input')).toBe(true)
    mounted.unmount()
    expect(document.activeElement).toBe(opener)
    opener.remove()
  })
})

async function search(mounted: Mounted, query: string): Promise<void> {
  const input = mounted.find('input.cp-input', HTMLInputElement)
  input.value = query
  input.dispatchEvent(new Event('input'))
  await mounted.settle()
}

function press(mounted: Mounted, key: string): KeyboardEvent {
  const pressed = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  mounted.find('input.cp-input').dispatchEvent(pressed)
  return pressed
}

const rowNames = (): string[] =>
  [...document.body.querySelectorAll('.cp-row .cp-name')].map((name) => name.textContent)
const selectedName = (): string | null =>
  document.body.querySelector('.cp-row.sel .cp-name')?.textContent ?? null

describe('CommandPalette', () => {
  it('focuses its search and lists commands by group, with their keys', async () => {
    const mounted = await mountPalette('all')
    expect(mounted.find('.cp').getAttribute('aria-modal')).toBe('true')
    expect(document.activeElement).toBe(mounted.find('input.cp-input'))
    expect(mounted.find('input.cp-input').getAttribute('placeholder')).toBe('Search commands…')
    expect(mounted.find('.cp-row').dataset['section']).toBe('File')
    expect(mounted.findAll('.cp-row[data-section]').map((row) => row.dataset['section'])).toEqual([
      ...new Set(mounted.findAll('.cp-row[data-section]').map((row) => row.dataset['section']))
    ])
    expect(mounted.findAll('.cp-kind')).toEqual([])
    await search(mounted, 'hide sidebar')
    const first = mounted.find('.cp-row')
    expect(first.querySelector('.cp-kind')?.textContent).toBe('View')
    expect(first.querySelector('.cp-keys')?.textContent).toBe('Ctrl+B')
    expect(first.hasAttribute('data-section')).toBe(false)
  })

  it('names the sidebar, the theme and the Quick Look-up keys as they stand when it opens', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    useSettingsStore().$patch({
      sidebarCollapsed: true,
      theme: 'dark',
      quickLookShortcut: 'Control+Shift+L'
    })
    const mounted = mountComponent(CommandPalette, {}, { api: { appVersion: '1.0.0' }, pinia })
    await mounted.settle()
    expect(rowNames()).toEqual(expect.arrayContaining(['Show Sidebar', 'Switch to Light Theme']))
    expect(rowNames()).not.toEqual(expect.arrayContaining(['Search Tools…']))
    await search(mounted, 'quick look-up')
    expect(mounted.find('.cp-row').querySelector('.cp-keys')?.textContent).toBe('Ctrl+Shift+L')
  })

  it('runs the chosen command on Enter and closes', async () => {
    const mounted = await mountPalette('all')
    await search(mounted, 'keyboard shortcuts')
    expect(mounted.find('.cp-row').querySelector('.cp-keys')).toBeNull()
    expect(mounted.find('.cp-row').querySelector('.cp-kind')?.textContent).toBe('Help')
    press(mounted, 'Enter')
    const shell = useUiStore()
    expect(shell.showShortcutsDialog).toBe(true)
    expect(shell.showCommandPalette).toBe(false)
  })

  it('says when no command matches', async () => {
    const mounted = await mountPalette('all')
    await search(mounted, 'qqqqzzzz')
    expect(mounted.find('.cp-empty').textContent.trim()).toBe('No matching command.')
  })

  it('moves the selection with the arrows and the pointer, scrolling it into view', async () => {
    const mounted = await mountPalette('all')
    press(mounted, 'ArrowDown')
    await mounted.settle()
    const second = mounted.findAll('.cp-row')[1]
    expect(second?.classList.contains('sel')).toBe(true)
    expect(scrolled).toEqual([second])
    mounted.findAll('.cp-row')[3]?.dispatchEvent(new MouseEvent('mouseenter'))
    await mounted.settle()
    expect(mounted.findAll('.cp-row')[3]?.classList.contains('sel')).toBe(true)
  })

  it('starts the selection over when the search changes', async () => {
    const mounted = await mountPalette('all')
    press(mounted, 'ArrowDown')
    await mounted.settle()
    await search(mounted, 'view')
    expect(rowNames().length).toBeGreaterThan(1)
    expect(selectedName()).toBe(rowNames()[0])
  })

  it('does nothing when the chosen row left with the search that just narrowed', async () => {
    const mounted = await mountPalette('all')
    press(mounted, 'ArrowDown')
    press(mounted, 'ArrowDown')
    press(mounted, 'ArrowDown')
    await mounted.settle()
    const input = mounted.find('input.cp-input', HTMLInputElement)
    input.value = 'keyboard shortcuts'
    input.dispatchEvent(new Event('input'))
    press(mounted, 'Enter')
    const shell = useUiStore()
    expect(shell.showCommandPalette).toBe(true)
    expect(shell.showShortcutsDialog).toBe(false)
  })

  it('lists tools by section with their kind, and opens one on click', async () => {
    const mounted = await mountPalette('tools')
    expect(mounted.find('input.cp-input').getAttribute('placeholder')).toBe('Search tools…')
    const first = mounted.find('.cp-row.tool')
    expect(first.dataset['section']).toBe('All tools')
    expect(first.querySelector('.cp-kind')?.textContent).not.toBe('')
    expect(mounted.findAll('.cp-row')[1]?.hasAttribute('data-section')).toBe(false)
    await search(mounted, 'json')
    mounted.find('.cp-row').click()
    expect(useUiStore().textTool).toBe('json')
  })

  it('says when no tool matches', async () => {
    const mounted = await mountPalette('tools')
    await search(mounted, 'qqqqzzzz')
    expect(mounted.find('.cp-empty').textContent.trim()).toBe('No matching tool.')
  })

  it('is a combobox over a listbox, naming the option the keys are on', async () => {
    const mounted = await mountPalette('all')
    const input = mounted.find('input.cp-input')
    const listbox = mounted.find('.cp-list')
    expect(input.getAttribute('role')).toBe('combobox')
    expect(input.getAttribute('aria-label')).toBe('Search commands…')
    expect(input.getAttribute('aria-expanded')).toBe('true')
    expect(input.getAttribute('aria-controls')).toBe(listbox.id)
    expect(listbox.getAttribute('role')).toBe('listbox')
    const rows = mounted.findAll('.cp-row')
    expect(rows.every((row) => row.getAttribute('role') === 'option')).toBe(true)
    expect(input.getAttribute('aria-activedescendant')).toBe(rows[0]?.id)
    press(mounted, 'ArrowDown')
    await mounted.settle()
    expect(input.getAttribute('aria-activedescendant')).toBe(rows[1]?.id)
    expect(rows.map((row) => row.getAttribute('aria-selected')).slice(0, 3)).toEqual([
      'false',
      'true',
      'false'
    ])
  })

  it('names no option when nothing matches', async () => {
    const mounted = await mountPalette('all')
    await search(mounted, 'zzzz no such command')
    const input = mounted.find('input.cp-input')
    expect(input.getAttribute('aria-expanded')).toBe('false')
    expect(input.hasAttribute('aria-activedescendant')).toBe(false)
    expect(mounted.find('.cp-empty').getAttribute('role')).toBe('presentation')
  })

  it('closes on Escape and on a click outside it', async () => {
    const mounted = await mountPalette('all')
    press(mounted, 'Escape')
    const shell = useUiStore()
    expect(shell.showCommandPalette).toBe(false)
    shell.showCommandPalette = true
    const backdrop = mounted.find('.cp-backdrop')
    backdrop.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    backdrop.click()
    expect(shell.showCommandPalette).toBe(false)
  })

  it('keeps Tab and a press on the list from moving focus out of the search', async () => {
    vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockReturnValue(document.body)
    const mounted = await mountPalette('all')
    const tab = press(mounted, 'Tab')
    expect(tab.defaultPrevented).toBe(true)
    const pressed = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    mounted.find('.cp-list').dispatchEvent(pressed)
    expect(pressed.defaultPrevented).toBe(true)
  })
})
