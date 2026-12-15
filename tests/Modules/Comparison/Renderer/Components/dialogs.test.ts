import { describe, expect, it } from 'vitest'
import CliBlockedDialog from '../../../../../src/Modules/Comparison/Renderer/Components/CliBlockedDialog.vue'
import ComparePromptDialog from '../../../../../src/Modules/Comparison/Renderer/Components/ComparePromptDialog.vue'
import PasteConfirmDialog from '../../../../../src/Modules/Comparison/Renderer/Components/PasteConfirmDialog.vue'
import { openComparison } from '../../../../Characterisation/Comparison/storeSubject'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'

const textOf = (element: Element): string => element.textContent.replaceAll(/\s+/g, ' ').trim()

function buttonNamed(label: string): HTMLElement {
  const found = [...document.body.querySelectorAll('button')].find(
    (button) => textOf(button) === label
  )
  if (!found) throw new Error(`no ${label} button`)
  return found
}

describe('CliBlockedDialog', () => {
  it('says the command line found no free tab, and goes on Got it or close', () => {
    const { typed: store } = openComparison()
    store.$patch({ cliBlocked: 'a.txt and b.txt could not open' })
    const dialog = mountComponent(CliBlockedDialog, { store })
    expect(textOf(dialog.find('h3'))).toBe('No free tab')
    expect(textOf(dialog.find('.dialog-note'))).toBe('a.txt and b.txt could not open')
    buttonNamed('Got it').click()
    expect(store.cliBlocked).toBeNull()
    store.$patch({ cliBlocked: 'again' })
    dialog.find('button.dialog-close').click()
    expect(store.cliBlocked).toBeNull()
  })
})

describe('ComparePromptDialog', () => {
  it('asks whether to compare the two files, naming both sides', () => {
    const dialog = mountComponent(ComparePromptDialog, {
      prompt: { previous: 'old.txt', next: 'new.txt' }
    })
    expect(textOf(dialog.find('h3'))).toBe('Compare with old.txt?')
    expect(textOf(dialog.find('.dialog-note'))).toBe('You opened new.txt while old.txt is open.')
    expect(dialog.findAll('.owp-name').map((name) => textOf(name))).toEqual(['old.txt', 'new.txt'])
  })

  it('answers compare, a tab of its own, or a tab when closed', () => {
    const dialog = mountComponent(ComparePromptDialog, { prompt: { previous: 'a', next: 'b' } })
    buttonNamed('Compare').click()
    buttonNamed('Open as new tab').click()
    dialog.find('button.dialog-close').click()
    expect(dialog.emissions('choose')).toEqual([['compare'], ['tab'], ['tab']])
  })
})

describe('PasteConfirmDialog', () => {
  it('asks before a paste, and answers paste or cancel', () => {
    const dialog = mountComponent(PasteConfirmDialog, { isOverwrite: false })
    expect(textOf(dialog.find('h3'))).toBe('Paste detected')
    expect(textOf(dialog.find('.dialog-note'))).toMatch(/^Paste your clipboard into the comparison/)
    buttonNamed('Paste').click()
    buttonNamed('Cancel').click()
    dialog.find('button.dialog-close').click()
    expect(dialog.emissions('confirm')).toEqual([[]])
    expect(dialog.emissions('cancel')).toEqual([[], []])
  })

  it('warns before a paste over both sides', () => {
    const dialog = mountComponent(PasteConfirmDialog, { isOverwrite: true })
    expect(textOf(dialog.find('h3'))).toBe('Overwrite pasted text?')
    expect(textOf(dialog.find('.dialog-note'))).toMatch(/^Both sides already have content/)
    buttonNamed('Overwrite').click()
    expect(dialog.emissions('confirm')).toEqual([[]])
  })
})
