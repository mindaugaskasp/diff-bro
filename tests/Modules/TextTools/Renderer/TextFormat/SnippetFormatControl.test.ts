import { describe, expect, it } from 'vitest'
import SnippetFormatControl from '../../../../../src/Modules/TextTools/Renderer/TextFormat/SnippetFormatControl.vue'
import { mountPart } from '../ToolPanel/toolPanel'

const mainButton = (control: ReturnType<typeof mountPart>): HTMLButtonElement =>
  control.find('.fmt-main', HTMLButtonElement)
const chooser = (control: ReturnType<typeof mountPart>): HTMLButtonElement =>
  control.find('button[aria-haspopup="menu"]', HTMLButtonElement)

describe('SnippetFormatControl', () => {
  it('is one control that says what it formats as', () => {
    const control = mountPart(SnippetFormatControl, { type: 'json' })
    expect(mainButton(control).textContent.trim()).toBe('Format as JSON')
    expect(chooser(control).ariaLabel).toBe('Format as another type')
    expect(control.findAll('select')).toEqual([])
  })

  it('formats as the type it names in one press', () => {
    const control = mountPart(SnippetFormatControl, { type: 'sql' })
    mainButton(control).click()
    expect(control.emissions('update:type')).toEqual([])
    expect(control.emissions('format')).toEqual([[]])
  })

  it('formats as another type picked from its chevron', async () => {
    const control = mountPart(SnippetFormatControl, { type: 'json' })
    chooser(control).click()
    await control.settle()
    const rows = control.findAll('.ctx-item')
    expect(rows.map((row) => row.textContent.trim())).toEqual(['JSON', 'XML', 'SQL'])
    rows[1]?.click()
    expect(control.emissions('update:type')).toEqual([['xml']])
    expect(control.emissions('format')).toEqual([[]])
  })

  it('holds both halves while disabled', () => {
    const control = mountPart(SnippetFormatControl, { type: 'json', isDisabled: true })
    expect(mainButton(control).disabled).toBe(true)
    expect(chooser(control).disabled).toBe(true)
  })
})
