import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useSnippetDocMenu } from '../../../../src/App/RendererProcess/Snippets/useSnippetDocMenu'

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('an action the menu does not offer', () => {
  it('does nothing', async () => {
    const emit = vi.fn()
    const menu = useSnippetDocMenu({ name: 'n', content: 'c', language: 'plaintext' }, emit)
    await menu.onAction('nope')
    expect(emit).not.toHaveBeenCalled()
  })
})
