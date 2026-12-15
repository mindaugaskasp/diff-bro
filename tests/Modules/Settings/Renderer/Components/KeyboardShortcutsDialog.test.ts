import { describe, expect, it } from 'vitest'
import KeyboardShortcutsDialog from '../../../../../src/Modules/Settings/Renderer/Components/KeyboardShortcutsDialog.vue'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'
import { settingsStoreOver } from './settingsStoreOver'

const QUICK_LOOK = 'Quick look-up (works app-wide)'

const keysFor = (label: string): string[] =>
  [...document.querySelectorAll('li')]
    .filter((row) => row.querySelector('.label')?.textContent === label)
    .map((row) => row.querySelector('kbd')?.textContent ?? '')

describe('KeyboardShortcutsDialog', () => {
  it('lists the reader’s own quick look-up binding under View, as the Mac writes it', async () => {
    const { store } = settingsStoreOver({ quickLookShortcut: 'CommandOrControl+Alt+K' })
    const dialog = mountComponent(KeyboardShortcutsDialog, { store, mod: '⌘', isMac: true })
    expect(dialog.find('.dialog-note').textContent).toBe('Shortcuts for macOS.')
    expect(keysFor(QUICK_LOOK)).toEqual(['⌘ ⌥ K'])
    store.setQuickLookShortcut('CommandOrControl+Shift+J')
    await dialog.settle()
    expect(keysFor(QUICK_LOOK)).toEqual(['⌘ ⇧ J'])
  })

  it('writes every binding for this system with its own modifier', () => {
    const { store } = settingsStoreOver({ quickLookShortcut: 'CommandOrControl+Alt+K' })
    const dialog = mountComponent(KeyboardShortcutsDialog, { store, mod: 'Ctrl', isMac: false })
    expect(dialog.find('.dialog-note').textContent).toBe('Shortcuts for this system.')
    expect(keysFor(QUICK_LOOK)).toEqual(['Ctrl+Alt+K'])
    expect(keysFor('Settings')).toEqual(['Ctrl+,'])
  })

  it('asks to close', () => {
    const { store } = settingsStoreOver()
    const dialog = mountComponent(KeyboardShortcutsDialog, { store, mod: 'Ctrl', isMac: false })
    dialog.find('button.dialog-close').click()
    expect(dialog.emissions('close')).toEqual([[]])
  })
})
