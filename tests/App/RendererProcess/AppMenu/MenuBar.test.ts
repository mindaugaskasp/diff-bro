import { describe, expect, it } from 'vitest'
import MenuBar from '../../../../src/App/RendererProcess/AppMenu/MenuBar.vue'
import { useSettingsStore } from '../../../../src/App/RendererProcess/Settings/useSettingsStore'
import { useUiStore } from '../../../../src/App/RendererProcess/Window/useUiStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

interface Asked {
  devTools: number
}

function mountBar(isPackaged: boolean): {
  asked: Asked
  mounted: ReturnType<typeof mountComponent>
} {
  const asked: Asked = { devTools: 0 }
  const mounted = mountComponent(
    MenuBar,
    {},
    {
      api: {
        appVersion: '1.2.3',
        isPackaged: () => Promise.resolve(isPackaged),
        toggleDevTools: () => {
          asked.devTools += 1
          return Promise.resolve()
        }
      }
    }
  )
  return { asked, mounted }
}

function topButton(label: string): HTMLButtonElement {
  const found = [...document.body.querySelectorAll('.menubar > .menu > button')].find(
    (button) => button.textContent.trim() === label
  )
  if (!(found instanceof HTMLButtonElement)) throw new Error(`no menu named ${label}`)
  return found
}

function rowNamed(label: string): HTMLButtonElement {
  const found = [...document.body.querySelectorAll('.dropdown button.item')].find(
    (button) => button.querySelector('span')?.textContent === label
  )
  if (!(found instanceof HTMLButtonElement)) throw new Error(`no row named ${label}`)
  return found
}

const openMenus = (): string[] =>
  [...document.body.querySelectorAll('.menubar > .menu > button[aria-expanded="true"]')].map(
    (button) => button.textContent.trim()
  )

function pressKey(key: string): void {
  window.dispatchEvent(new KeyboardEvent('keydown', { key }))
}

function pressOn(target: Element | null, key: string): void {
  target?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
}

describe('MenuBar, by keyboard', () => {
  it('is a menubar of menu items with one tab stop', async () => {
    const { mounted } = mountBar(true)
    await mounted.settle()
    const bar = mounted.find('.menubar')
    expect([bar.getAttribute('role'), bar.getAttribute('aria-label')]).toEqual([
      'menubar',
      'Menu bar'
    ])
    const tops = mounted.findAll('.menubar > .menu > button')
    expect(tops.every((top) => top.getAttribute('role') === 'menuitem')).toBe(true)
    expect(tops.map((top) => top.tabIndex).slice(0, 3)).toEqual([0, -1, -1])
    expect(mounted.findAll('.menubar > .menu').every((wrap) => wrap.role === 'none')).toBe(true)
  })

  it('opens a menu onto its first row, walks to the next menu, and closes back on its button', async () => {
    const { mounted } = mountBar(true)
    topButton('File').focus()
    pressOn(document.activeElement, 'ArrowDown')
    await mounted.settle()
    expect(openMenus()).toEqual(['File'])
    expect(document.activeElement?.textContent).toContain('Open Left…')
    pressOn(document.activeElement, 'ArrowRight')
    await mounted.settle()
    expect(openMenus()).toEqual(['Edit'])
    expect(document.activeElement?.textContent).toContain('Swap Sides')
    pressKey('Escape')
    await mounted.settle()
    expect(openMenus()).toEqual([])
    expect(document.activeElement).toBe(topButton('Edit'))
  })

  it('takes focus on F10 and on Alt alone, until it is taken down', async () => {
    const { mounted } = mountBar(true)
    await mounted.settle()
    pressKey('F10')
    expect(document.activeElement).toBe(topButton('File'))
    pressKey('F10')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Alt' }))
    window.dispatchEvent(new Event('pointerdown'))
    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Alt' }))
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Alt' }))
    window.dispatchEvent(new Event('blur'))
    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Alt' }))
    expect(document.activeElement).toBe(document.body)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Alt' }))
    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Alt' }))
    expect(document.activeElement).toBe(topButton('File'))
    const file = topButton('File')
    file.blur()
    mounted.unmount()
    pressKey('F10')
    expect(document.activeElement).not.toBe(file)
  })
})

describe('MenuBar', () => {
  it('opens a menu on click and closes it on a second click', async () => {
    const { mounted } = mountBar(true)
    topButton('Help').click()
    await mounted.settle()
    expect(openMenus()).toEqual(['Help'])
    expect(mounted.find('.dropdown').textContent).toContain('Diff Bro v1.2.3')
    topButton('Help').click()
    await mounted.settle()
    expect(openMenus()).toEqual([])
    expect(mounted.findAll('.menu-backdrop')).toEqual([])
  })

  it('follows the pointer to another menu only while one is open', async () => {
    const { mounted } = mountBar(true)
    topButton('View').dispatchEvent(new MouseEvent('mouseenter'))
    await mounted.settle()
    expect(openMenus()).toEqual([])
    topButton('Help').click()
    topButton('View').dispatchEvent(new MouseEvent('mouseenter'))
    await mounted.settle()
    expect(openMenus()).toEqual(['View'])
  })

  it('runs a picked entry through the command registry and closes', async () => {
    const { mounted } = mountBar(true)
    topButton('Help').click()
    await mounted.settle()
    rowNamed('Keyboard Shortcuts').click()
    await mounted.settle()
    expect(useUiStore().showShortcutsDialog).toBe(true)
    expect(openMenus()).toEqual([])
  })

  it('closes on Escape and stays open on any other key', async () => {
    const { mounted } = mountBar(true)
    topButton('Help').click()
    pressKey('Enter')
    await mounted.settle()
    expect(openMenus()).toEqual(['Help'])
    pressKey('Escape')
    await mounted.settle()
    expect(openMenus()).toEqual([])
  })

  it('closes when the backdrop is clicked or right-clicked', async () => {
    const { mounted } = mountBar(true)
    topButton('Help').click()
    await mounted.settle()
    mounted.find('.menu-backdrop').click()
    await mounted.settle()
    expect(openMenus()).toEqual([])
    topButton('Help').click()
    await mounted.settle()
    mounted
      .find('.menu-backdrop')
      .dispatchEvent(new MouseEvent('contextmenu', { cancelable: true }))
    await mounted.settle()
    expect(openMenus()).toEqual([])
  })

  it('renames the sidebar and theme rows as the window changes under an open menu', async () => {
    const { mounted } = mountBar(true)
    const settings = useSettingsStore()
    settings.$patch({ sidebarCollapsed: false, theme: 'light' })
    topButton('View').click()
    await mounted.settle()
    expect(rowNamed('Hide Sidebar').querySelector('kbd')?.textContent).toBe('Ctrl+B')
    expect(rowNamed('Switch to Dark Theme').querySelector('kbd')?.textContent).toBe('Ctrl+D')
    settings.$patch({ sidebarCollapsed: true, theme: 'matrix' })
    await mounted.settle()
    expect(() => rowNamed('Show Sidebar')).not.toThrow()
    expect(() => rowNamed('Switch to Light Theme')).not.toThrow()
    expect(() => rowNamed('Hide Sidebar')).toThrow()
  })

  it('shows the Quick Look-up keys set in Settings', async () => {
    const { mounted } = mountBar(true)
    useSettingsStore().$patch({ quickLookShortcut: 'Control+Shift+L' })
    topButton('View').click()
    await mounted.settle()
    expect(rowNamed('Quick Look-up').querySelector('kbd')?.textContent).toBe('Ctrl+Shift+L')
  })

  it('opens Tools with Search Tools…, which raises the palette on its tools alone', async () => {
    const { mounted } = mountBar(true)
    topButton('Tools').click()
    await mounted.settle()
    const rows = [...document.body.querySelectorAll('.dropdown > *')]
    expect(rows[0]?.querySelector('span')?.textContent).toBe('Search Tools…')
    expect(rows[0]?.querySelector('kbd')).toBeNull()
    expect(rows[1]?.className).toContain('sep')
    rowNamed('Search Tools…').click()
    await mounted.settle()
    const shell = useUiStore()
    expect([shell.paletteScope, shell.showCommandPalette]).toEqual(['tools', true])
  })

  it('lists Add Trusted Key… in Security itself, behind no submenu', async () => {
    const { mounted } = mountBar(true)
    topButton('Security').click()
    await mounted.settle()
    const direct = [...document.body.querySelectorAll('.menubar .menu > .dropdown > button.item')]
    expect(direct.map((row) => row.querySelector('span')?.textContent)).toEqual([
      'Add Trusted Key…'
    ])
  })

  it('offers developer tools only to a build that is not packaged', async () => {
    const packaged = mountBar(true)
    await packaged.mounted.settle()
    topButton('View').click()
    await packaged.mounted.settle()
    expect(() => rowNamed('Toggle Developer Tools')).toThrow()
    packaged.mounted.unmount()
    const unpackaged = mountBar(false)
    await unpackaged.mounted.settle()
    topButton('View').click()
    await unpackaged.mounted.settle()
    rowNamed('Toggle Developer Tools').click()
    expect(unpackaged.asked.devTools).toBe(1)
  })
})
