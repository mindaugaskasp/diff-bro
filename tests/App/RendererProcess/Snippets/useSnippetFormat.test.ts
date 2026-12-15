import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { useDiffStore } from '../../../../src/App/RendererProcess/Comparison/useDiffStore'
import { useSnippetFormat } from '../../../../src/App/RendererProcess/Snippets/useSnippetFormat'

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('a format type the control does not list', () => {
  it('is named by itself in the notice', () => {
    const notice = vi.spyOn(useDiffStore(), 'showNotice')
    const control = useSnippetFormat({
      content: ref('not json'),
      language: ref('plaintext'),
      apply: vi.fn()
    })
    control.type.value = 'nope'
    control.format()
    expect(notice).toHaveBeenCalledTimes(1)
  })
})
