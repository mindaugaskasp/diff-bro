import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import SettingToggle from '../../../../src/Shared/Ui/Control/SettingToggle.vue'
import { mountComponent } from '../mountComponent'

describe('SettingToggle', () => {
  it('starts unchecked and enabled, its label from the slot', () => {
    const mounted = mountComponent(SettingToggle, {}, { slots: { default: () => h('b', 'Wrap') } })
    const box = mounted.find('input', HTMLInputElement)
    expect(box.checked).toBe(false)
    expect(box.disabled).toBe(false)
    expect(mounted.find('label').classList.contains('disabled')).toBe(false)
    expect(mounted.find('label span b').textContent).toBe('Wrap')
  })

  it('shows a checked, disabled state', () => {
    const mounted = mountComponent(SettingToggle, { isChecked: true, isDisabled: true })
    const box = mounted.find('input', HTMLInputElement)
    expect(box.checked).toBe(true)
    expect(box.disabled).toBe(true)
    expect(mounted.find('label').classList.contains('disabled')).toBe(true)
  })

  it('tells the parent the new state on every change', () => {
    const mounted = mountComponent(SettingToggle, {})
    const box = mounted.find('input', HTMLInputElement)
    box.click()
    box.click()
    expect(mounted.emissions('change')).toEqual([[true], [false]])
  })
})
