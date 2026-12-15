import { describe, expect, it } from 'vitest'
import SettingsUnsavedDialog from '../../../../../src/Modules/Settings/Renderer/Components/SettingsUnsavedDialog.vue'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'

const buttonNamed = (name: string): HTMLButtonElement => {
  const found = [...document.querySelectorAll('button')].find(
    (button) => button.textContent.trim() === name
  )
  if (!found) throw new Error(`no button named ${name}`)
  return found
}

describe('SettingsUnsavedDialog', () => {
  it('asks whether to save the settings', () => {
    const dialog = mountComponent(SettingsUnsavedDialog, {})
    expect(document.body.textContent).toContain('Save your settings?')
    expect(dialog.find('.dialog-note').textContent).toBe(
      "You changed settings that haven't been saved yet."
    )
  })

  it('answers with the choice pressed', () => {
    const dialog = mountComponent(SettingsUnsavedDialog, {})
    buttonNamed('Save').click()
    buttonNamed('Discard').click()
    buttonNamed('Keep editing').click()
    expect(dialog.emissions('answer')).toEqual([['save'], ['discard'], ['keep']])
  })

  it('goes on editing when it is closed', () => {
    const dialog = mountComponent(SettingsUnsavedDialog, {})
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(dialog.emissions('answer')).toEqual([['keep']])
  })
})
