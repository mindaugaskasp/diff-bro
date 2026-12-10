import { describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { useSnippetFormat } from '../../../src/renderer/src/composables/useSnippetFormat'

function harness({ content = '', language = 'plaintext' } = {}) {
  const text = ref(content)
  const lang = ref(language)
  const apply = vi.fn((next) => (text.value = next))
  const refuse = vi.fn()
  return {
    text,
    lang,
    apply,
    refuse,
    ...useSnippetFormat({ content: text, language: lang, apply, refuse })
  }
}

describe('useSnippetFormat', () => {
  it('starts on what the snippet suggests and follows it until a type is picked', () => {
    const h = harness({ content: '{"a":1}' })
    expect(h.type.value).toBe('json')
    h.text.value = '<a/>'
    expect(h.type.value).toBe('xml')

    h.type.value = 'sql'
    h.text.value = '{"a":1}'
    expect(h.type.value).toBe('sql')
  })

  it('formats as the chosen type and leaves the language alone', () => {
    const h = harness({ content: '{"a":1}', language: 'claude' })
    h.format()
    expect(h.apply).toHaveBeenCalledWith('{\n  "a": 1\n}')
    expect(h.lang.value).toBe('claude')
    expect(h.refuse).not.toHaveBeenCalled()
  })

  it('leaves invalid content untouched and names the type it was not', () => {
    const h = harness({ content: '{"a":1}' })
    h.type.value = 'xml'
    h.format()
    expect(h.apply).not.toHaveBeenCalled()
    expect(h.text.value).toBe('{"a":1}')
    expect(h.refuse).toHaveBeenCalledWith('xml')
  })

  it('has nothing to format in an empty snippet', () => {
    const h = harness({ content: '   ' })
    expect(h.canFormat.value).toBe(false)
    h.format()
    expect(h.apply).not.toHaveBeenCalled()
    expect(h.refuse).not.toHaveBeenCalled()
  })
})
