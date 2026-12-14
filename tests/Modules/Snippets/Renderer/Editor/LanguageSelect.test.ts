import { describe, expect, it } from 'vitest'
import LanguageSelect from '../../../../../src/Modules/Snippets/Renderer/Editor/LanguageSelect.vue'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'

const optionLabels = (picker: HTMLSelectElement): string[] =>
  [...picker.options].map((option) => option.textContent.trim())

describe('LanguageSelect', () => {
  it('is named by its label and shows the chosen language', () => {
    const picker = mountComponent(LanguageSelect, {
      label: 'Snippet language',
      modelValue: 'json'
    }).find('select.lang-select', HTMLSelectElement)
    expect(picker.getAttribute('aria-label')).toBe('Snippet language')
    expect(picker.value).toBe('json')
  })

  it('lists every language, Auto carrying what it resolved to', () => {
    const picker = mountComponent(LanguageSelect, {
      label: 'Language',
      modelValue: 'auto',
      resolved: 'python'
    }).find('select', HTMLSelectElement)
    expect(optionLabels(picker).slice(0, 3)).toEqual([
      'Auto-detect · Python',
      'Plain text',
      'Claude prompt / link'
    ])
    expect(picker.options).toHaveLength(23)
  })

  it('reads Auto as plain text until something is resolved, or when what resolved is unknown', async () => {
    const mounted = mountComponent(LanguageSelect, { label: 'Language', modelValue: 'auto' })
    const picker = mounted.find('select', HTMLSelectElement)
    expect(optionLabels(picker)[0]).toBe('Auto-detect · Plain text')
    await mounted.setProps({ resolved: 'cobol' })
    expect(optionLabels(picker)[0]).toBe('Auto-detect · Plain text')
  })

  it('hands the picked language back', () => {
    const mounted = mountComponent(LanguageSelect, { label: 'Language', modelValue: 'auto' })
    const picker = mounted.find('select', HTMLSelectElement)
    picker.value = 'sql'
    picker.dispatchEvent(new Event('change'))
    expect(mounted.emissions('update:modelValue')).toEqual([['sql']])
  })
})
