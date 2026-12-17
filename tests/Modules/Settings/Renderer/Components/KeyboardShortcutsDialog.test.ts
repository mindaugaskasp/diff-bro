import { describe, expect, it } from 'vitest'
import KeyboardShortcutsDialog from '../../../../../src/Modules/Settings/Renderer/Components/KeyboardShortcutsDialog.vue'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'
import { settingsStoreOver } from './settingsStoreOver'

type Dialog = ReturnType<typeof mountComponent>

const QUICK_LOOK = 'Quick look-up (works app-wide)'

const keysFor = (label: string): string[] =>
  [...document.querySelectorAll('li')]
    .filter((row) => row.querySelector('.label')?.textContent === label)
    .map((row) => row.querySelector('kbd')?.textContent ?? '')

function openDialog(): Dialog {
  const { store } = settingsStoreOver({ quickLookShortcut: 'CommandOrControl+Alt+K' })
  return mountComponent(KeyboardShortcutsDialog, { store, mod: 'Ctrl', isMac: false })
}

const filterOf = (dialog: Dialog): HTMLInputElement =>
  dialog.find('.field-search input', HTMLInputElement)

async function filterBy(dialog: Dialog, typed: string): Promise<void> {
  filterOf(dialog).value = typed
  filterOf(dialog).dispatchEvent(new Event('input'))
  await dialog.settle()
}

const labels = (dialog: Dialog): string[] =>
  dialog.findAll('li .label').map((label) => label.textContent)
const headings = (dialog: Dialog): string[] =>
  dialog.findAll('.group h4').map((heading) => heading.textContent)

function pressEscape(dialog: Dialog): void {
  filterOf(dialog).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
}

describe('KeyboardShortcutsDialog', () => {
  it('lists the reader’s own quick look-up binding under View, as the Mac writes it', async () => {
    const { store } = settingsStoreOver({ quickLookShortcut: 'CommandOrControl+Alt+K' })
    mountComponent(KeyboardShortcutsDialog, { store, mod: '⌘', isMac: true })
    expect(keysFor(QUICK_LOOK)).toEqual(['⌘ ⌥ K'])
    store.setQuickLookShortcut('CommandOrControl+Shift+J')
    await Promise.resolve()
    expect(keysFor(QUICK_LOOK)).toEqual(['⌘ ⇧ J'])
  })

  it('writes every binding for this system with its own modifier', () => {
    openDialog()
    expect(keysFor(QUICK_LOOK)).toEqual(['Ctrl+Alt+K'])
    expect(keysFor('Settings')).toEqual(['Ctrl+,'])
  })

  it('opens wide, on a focused filter where its sentence was', () => {
    const dialog = openDialog()
    expect(dialog.find('.dialog').style.width).toBe('var(--dialog-large)')
    expect(dialog.findAll('.dialog-note')).toEqual([])
    expect(filterOf(dialog).placeholder).toBe('Filter shortcuts')
    expect(filterOf(dialog).getAttribute('aria-label')).toBe('Filter shortcuts')
    expect(document.activeElement).toBe(filterOf(dialog))
  })

  it('asks to close', () => {
    const dialog = openDialog()
    dialog.find('button.dialog-close').click()
    expect(dialog.emissions('close')).toEqual([[]])
  })
})

describe('KeyboardShortcutsDialog, filtered', () => {
  it('keeps the rows whose label matches, under their own groups only', async () => {
    const dialog = openDialog()
    const everyGroup = headings(dialog).length
    await filterBy(dialog, 'SETTINGS')
    expect(labels(dialog)).toEqual(['Settings'])
    expect(headings(dialog)).toEqual(['File'])
    await filterBy(dialog, '')
    expect(headings(dialog)).toHaveLength(everyGroup)
  })

  it('keeps the rows whose keys match', async () => {
    const dialog = openDialog()
    await filterBy(dialog, 'ctrl+alt+k')
    expect(labels(dialog)).toEqual([QUICK_LOOK])
  })

  it('says so when nothing matches', async () => {
    const dialog = openDialog()
    expect(dialog.findAll('.no-matches')).toEqual([])
    await filterBy(dialog, 'zzzz')
    expect(dialog.find('.no-matches').textContent).toBe('No matches')
    expect(dialog.findAll('.groups')).toEqual([])
  })

  it('empties the filter on Escape, and closes on the next', async () => {
    const dialog = openDialog()
    await filterBy(dialog, 'settings')
    pressEscape(dialog)
    await dialog.settle()
    expect(filterOf(dialog).value).toBe('')
    expect(dialog.emissions('close')).toEqual([])
    pressEscape(dialog)
    expect(dialog.emissions('close')).toEqual([[]])
  })
})
