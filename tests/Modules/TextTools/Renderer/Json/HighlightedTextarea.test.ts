import { describe, expect, it } from 'vitest'
import HighlightedTextarea from '../../../../../src/Modules/TextTools/Renderer/Json/HighlightedTextarea.vue'
import { type Panel, mountPart, textOf, typeInto } from '../ToolPanel/toolPanel'

const mountField = (text: string, placeholder?: string): Panel =>
  mountPart(HighlightedTextarea, {
    modelValue: text,
    language: 'json',
    label: 'JSON',
    ...(placeholder === undefined ? {} : { placeholder })
  })

describe('HighlightedTextarea', () => {
  it('labels the field, with no placeholder unless one is given', () => {
    const bare = mountField('').find('textarea.hl-text', HTMLTextAreaElement)
    expect(bare.getAttribute('aria-label')).toBe('JSON')
    expect(bare.placeholder).toBe('')
    expect(mountField('', 'Paste…').findAll('textarea')[1]?.getAttribute('placeholder')).toBe(
      'Paste…'
    )
  })

  it('paints the text in colour behind the field, a line each', () => {
    const field = mountField('{"a": 1}\n\n2')
    const lines = field.findAll('pre.hl-layer > div')
    expect(lines).toHaveLength(3)
    expect(lines[0]?.querySelector('.syn-number')?.textContent).toBe('1')
    expect(textOf(lines[1])).toBe('​')
  })

  it('reports each edit as the new text', async () => {
    const field = mountField('')
    await typeInto(field, 'textarea', '[]')
    expect(field.emissions('update:modelValue')).toEqual([['[]']])
  })

  it('drops the colour while an input method composes', async () => {
    const field = mountField('1')
    const textarea = field.find('textarea')
    textarea.dispatchEvent(new CompositionEvent('compositionstart'))
    await field.settle()
    expect(textarea.classList.contains('plain')).toBe(true)
    expect(field.findAll('pre.hl-layer > div')).toHaveLength(0)
    textarea.dispatchEvent(new CompositionEvent('compositionend'))
    await field.settle()
    expect(textarea.classList.contains('plain')).toBe(false)
    expect(textarea.classList.contains('long')).toBe(false)
  })

  it('wraps a body past the colouring cap, plain', () => {
    const textarea = mountField('x'.repeat(20_001)).find('textarea')
    expect(['plain', 'long'].map((name) => textarea.classList.contains(name))).toEqual([true, true])
  })

  it('scrolls the colour layer with the field', () => {
    const field = mountField('1')
    const textarea = field.find('textarea')
    textarea.scrollTop = 40
    textarea.scrollLeft = 12
    textarea.dispatchEvent(new Event('scroll'))
    const layer = field.find('pre.hl-layer')
    expect([layer.scrollTop, layer.scrollLeft]).toEqual([40, 12])
    field.unmount()
    expect(field.root.querySelector('textarea')).toBeNull()
  })
})
