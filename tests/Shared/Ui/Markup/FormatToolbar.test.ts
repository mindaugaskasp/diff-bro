import { describe, expect, it } from 'vitest'
import FormatToolbar from '../../../../src/Shared/Ui/Markup/FormatToolbar.vue'
import { mountComponent } from '../mountComponent'

const ACTIONS = [
  { id: 'bold', labelKey: 'markup.bold', syntax: '*text*', icon: 'bold' },
  { id: 'italic', labelKey: 'markup.italic', syntax: '_text_', text: 'I' }
]

describe('FormatToolbar', () => {
  it('tips each button with its translated label and its untranslated syntax', () => {
    const mounted = mountComponent(FormatToolbar, { actions: ACTIONS })
    const [bold, italic] = mounted.findAll('button.fmt-btn')
    expect(mounted.find('.format-toolbar').getAttribute('aria-label')).toBe('Formatting')
    expect(bold?.dataset['tip']).toBe('Bold  *text*')
    expect(bold?.getAttribute('aria-label')).toBe('Bold  *text*')
    expect(italic?.dataset['tip']).toBe('Italic  _text_')
  })

  it('draws an icon, or the text a button has instead', () => {
    const [bold, italic] = mountComponent(FormatToolbar, { actions: ACTIONS }).findAll('button')
    expect(bold?.querySelector('svg.app-icon')).not.toBeNull()
    expect(bold?.classList.contains('fmt-btn-text')).toBe(false)
    expect(italic?.querySelector('svg')).toBeNull()
    expect(italic?.textContent.trim()).toBe('I')
    expect(italic?.classList.contains('fmt-btn-text')).toBe(true)
  })

  it('emits the id of the button clicked, and keeps the editor focused on a press', () => {
    const mounted = mountComponent(FormatToolbar, { actions: ACTIONS })
    const press = new MouseEvent('mousedown', { cancelable: true })
    mounted.findAll('button')[1]?.dispatchEvent(press)
    for (const button of mounted.findAll('button')) button.click()
    expect(press.defaultPrevented).toBe(true)
    expect(mounted.emissions('action')).toEqual([['bold'], ['italic']])
  })

  it('disables every button together', () => {
    const buttons = mountComponent(FormatToolbar, { actions: ACTIONS, isDisabled: true }).findAll(
      'button'
    )
    expect(buttons.map((button) => button.hasAttribute('disabled'))).toEqual([true, true])
  })
})
