import { describe, expect, it } from 'vitest'
import PassphraseField from '../../../../src/Shared/Ui/Control/PassphraseField.vue'
import { mountComponent } from '../mountComponent'

type Mounted = ReturnType<typeof mountComponent>

const inputOf = (mounted: Mounted): HTMLInputElement => mounted.find('input', HTMLInputElement)

describe('PassphraseField', () => {
  it('is a masked input named by its label alone', () => {
    const mounted = mountComponent(PassphraseField, { modelValue: 'secret', label: 'Passphrase' })
    const input = inputOf(mounted)
    expect(input.type).toBe('password')
    expect(input.value).toBe('secret')
    expect(input.getAttribute('autocomplete')).toBe('off')
    expect(input.getAttribute('spellcheck')).toBe('false')
    const label = mounted.find('label', HTMLLabelElement)
    expect(label.textContent).toBe('Passphrase')
    expect(label.htmlFor).toBe(input.id)
    expect(label.contains(mounted.find('button.eye'))).toBe(false)
  })

  it('ties the line that says what is wrong to the input, and only while it says something', async () => {
    const mounted = mountComponent(PassphraseField, {
      modelValue: '',
      label: 'Passphrase',
      hasIssueLine: true
    })
    const input = inputOf(mounted)
    expect([input.getAttribute('aria-invalid'), input.hasAttribute('aria-describedby')]).toEqual([
      'false',
      false
    ])
    await mounted.setProps({ issue: 'Too short' })
    expect(input.getAttribute('aria-invalid')).toBe('true')
    const issueId = input.getAttribute('aria-describedby') ?? ''
    expect(document.getElementById(issueId)?.textContent).toBe('Too short')
  })

  it('tells what was typed', () => {
    const mounted = mountComponent(PassphraseField, { modelValue: '', label: 'Passphrase' })
    const input = inputOf(mounted)
    input.value = 'typed'
    input.dispatchEvent(new Event('input'))
    expect(mounted.emissions('update:modelValue')).toEqual([['typed']])
  })

  it('shows and hides what was typed from its eye, saying which it will do', async () => {
    const mounted = mountComponent(PassphraseField, { modelValue: 'secret', label: 'Passphrase' })
    const eye = mounted.find('button.eye', HTMLButtonElement)
    expect(eye.type).toBe('button')
    expect(eye.getAttribute('aria-label')).toBe('Show passphrase')
    expect(eye.getAttribute('aria-pressed')).toBe('false')
    eye.click()
    await mounted.settle()
    expect(inputOf(mounted).type).toBe('text')
    expect(inputOf(mounted).value).toBe('secret')
    expect(eye.getAttribute('aria-label')).toBe('Hide passphrase')
    expect(eye.getAttribute('aria-pressed')).toBe('true')
    expect(mounted.emissions('update:isRevealed')).toEqual([[true]])
    eye.click()
    await mounted.settle()
    expect(inputOf(mounted).type).toBe('password')
  })

  it('keeps the focus where it was when the eye is pressed', () => {
    const mounted = mountComponent(PassphraseField, { modelValue: '', label: 'Passphrase' })
    const press = new MouseEvent('mousedown', { cancelable: true })
    mounted.find('button.eye').dispatchEvent(press)
    expect(press.defaultPrevented).toBe(true)
  })

  it('follows another field’s eye when it has none', async () => {
    const mounted = mountComponent(PassphraseField, {
      modelValue: 'secret',
      label: 'Repeat passphrase',
      isEyeless: true,
      isRevealed: false
    })
    expect(mounted.root.querySelector('button')).toBeNull()
    await mounted.setProps({ isRevealed: true })
    expect(inputOf(mounted).type).toBe('text')
  })

  it('leaves the focus alone unless asked to take it', () => {
    const mounted = mountComponent(PassphraseField, { modelValue: '', label: 'Passphrase' })
    expect(document.activeElement).not.toBe(inputOf(mounted))
  })

  it('takes the focus when asked to', () => {
    const mounted = mountComponent(PassphraseField, {
      modelValue: '',
      label: 'Passphrase',
      shouldFocus: true
    })
    expect(document.activeElement).toBe(inputOf(mounted))
  })
})
