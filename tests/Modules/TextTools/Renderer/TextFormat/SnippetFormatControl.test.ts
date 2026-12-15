import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import SnippetFormatControl from '../../../../../src/Modules/TextTools/Renderer/TextFormat/SnippetFormatControl.vue'
import { mountPart } from '../ToolPanel/toolPanel'

describe('SnippetFormatControl', () => {
  it('offers each format type, with the one given picked', () => {
    const control = mountPart(SnippetFormatControl, { type: 'json' })
    const select = control.find('select', HTMLSelectElement)
    expect(select.getAttribute('aria-label')).toBe('Format as')
    expect(select.value).toBe('json')
    expect(select.options.length).toBeGreaterThan(1)
  })

  it('reports a picked type and asks to format', async () => {
    const control = mountPart(SnippetFormatControl, { type: 'json' })
    const select = control.find('select', HTMLSelectElement)
    select.value = 'xml'
    select.dispatchEvent(new Event('change'))
    await nextTick()
    control.find('button').click()
    expect(control.emissions('update:type')).toEqual([['xml']])
    expect(control.emissions('format')).toEqual([[]])
  })

  it('holds both controls while disabled', () => {
    const control = mountPart(SnippetFormatControl, { type: 'json', isDisabled: true })
    expect(control.find('select', HTMLSelectElement).disabled).toBe(true)
    expect(control.find('button', HTMLButtonElement).disabled).toBe(true)
  })
})
