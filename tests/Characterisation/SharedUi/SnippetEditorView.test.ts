import { describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { useSnippetEditorView } from './subject'

const settle = async (): Promise<void> => {
  await nextTick()
  await nextTick()
}

describe('useSnippetEditorView', () => {
  it('opens on the rendered view, saved or not', () => {
    const view = useSnippetEditorView({ layout: vi.fn(), toggleReveal: vi.fn() })
    expect(view.plain.value).toBe(false)
  })

  it('relayouts Monaco when switched to plain', async () => {
    const layout = vi.fn()
    const view = useSnippetEditorView({ layout, toggleReveal: vi.fn() })
    view.plain.value = true
    await settle()
    expect(layout).toHaveBeenCalled()
  })

  it('does not relayout when switched back to the rendered view', async () => {
    const layout = vi.fn()
    const view = useSnippetEditorView({ layout, toggleReveal: vi.fn() })
    view.plain.value = true
    await settle()
    view.plain.value = false
    await settle()
    expect(layout).toHaveBeenCalledOnce()
  })

  it('reveals at once and relayouts a tick later', async () => {
    const layout = vi.fn()
    const toggleReveal = vi.fn()
    const view = useSnippetEditorView({ layout, toggleReveal })
    view.revealAndLayout()
    expect(toggleReveal).toHaveBeenCalledOnce()
    expect(layout).not.toHaveBeenCalled()
    await nextTick()
    expect(layout).toHaveBeenCalledOnce()
  })
})
