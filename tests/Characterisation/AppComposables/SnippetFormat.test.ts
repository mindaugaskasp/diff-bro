import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { type Ref, ref } from 'vue'
import { useDiffStore } from '../../../src/App/RendererProcess/Comparison/useDiffStore'
import { t } from '../../../src/Shared/Ui/Locale/t'
import { type SnippetFormat, useSnippetFormat } from './subject'

interface Harness extends SnippetFormat {
  text: Ref<string>
  lang: Ref<string>
  apply: ReturnType<typeof vi.fn<(next: string) => void>>
  refuse: ReturnType<typeof vi.fn<(type: string) => void>>
}

function harness(start: { content?: string; language?: string } = {}): Harness {
  const text = ref(start.content ?? '')
  const lang = ref(start.language ?? 'plaintext')
  const apply = vi.fn<(next: string) => void>((next) => {
    text.value = next
  })
  const refuse = vi.fn<(type: string) => void>()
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
    const format = harness({ content: '{"a":1}' })
    expect(format.type.value).toBe('json')
    format.text.value = '<a/>'
    expect(format.type.value).toBe('xml')

    format.type.value = 'sql'
    format.text.value = '{"a":1}'
    expect(format.type.value).toBe('sql')
  })

  it('formats as the chosen type and leaves the language alone', () => {
    const format = harness({ content: '{"a":1}', language: 'claude' })
    format.format()
    expect(format.apply).toHaveBeenCalledWith('{\n  "a": 1\n}')
    expect(format.lang.value).toBe('claude')
    expect(format.refuse).not.toHaveBeenCalled()
  })

  it('leaves invalid content untouched and names the type it was not', () => {
    const format = harness({ content: '{"a":1}' })
    format.type.value = 'xml'
    format.format()
    expect(format.apply).not.toHaveBeenCalled()
    expect(format.text.value).toBe('{"a":1}')
    expect(format.refuse).toHaveBeenCalledWith('xml')
  })

  it('has nothing to format in an empty snippet', () => {
    const format = harness({ content: '   ' })
    expect(format.canFormat.value).toBe(false)
    format.format()
    expect(format.apply).not.toHaveBeenCalled()
    expect(format.refuse).not.toHaveBeenCalled()
  })

  it('says in a notice which type the content was not, where no refusal is given', () => {
    setActivePinia(createPinia())
    const text = ref('{"a":1}')
    const apply = vi.fn<(next: string) => void>()
    const format = useSnippetFormat({ content: text, language: ref('plaintext'), apply })
    format.type.value = 'xml'
    format.format()
    expect(apply).not.toHaveBeenCalled()
    expect(useDiffStore().notice).toBe(t('snippetFormat.invalid', { type: 'XML' }))
  })
})
