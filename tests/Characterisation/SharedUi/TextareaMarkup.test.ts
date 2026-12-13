// The launcher writes into a plain textarea, so the markup transforms — which
// take whole text plus offsets — need the offsets read off the element and the
// new selection written back to it.
import { type Mock, describe, expect, it, vi } from 'vitest'
import { type Ref, nextTick, ref } from 'vue'
import { type Marked, type TextareaLike, applyMarkdownAction, useTextareaMarkup } from './subject'

interface FakeTextarea extends TextareaLike {
  focus: Mock<() => void>
  setSelectionRange: Mock<(start: number, end: number) => void>
}

interface Harness {
  text: Ref<string>
  node: FakeTextarea
  applySelectionEdit: (transform: (marked: Marked) => Marked | null) => void
}

const harness = (body: string, [start, end]: [number, number]): Harness => {
  const text = ref(body)
  const node: FakeTextarea = {
    selectionStart: start,
    selectionEnd: end,
    focus: vi.fn(),
    setSelectionRange: vi.fn()
  }
  return { text, node, ...useTextareaMarkup(ref(node), text) }
}

const bold = (marked: Marked): Marked | null => applyMarkdownAction('bold', marked)
const ignore = (): void => undefined

describe('useTextareaMarkup', () => {
  it('wraps the selection and leaves the caret inside it', async () => {
    const markup = harness('release notes', [0, 7])
    markup.applySelectionEdit(bold)
    expect(markup.text.value).toBe('**release** notes')

    await nextTick()
    expect(markup.node.setSelectionRange).toHaveBeenCalledWith(2, 9)
    expect(markup.node.focus).toHaveBeenCalled()
  })

  it('acts at the caret when nothing is selected', () => {
    const markup = harness('note', [4, 4])
    markup.applySelectionEdit(bold)
    expect(markup.text.value).toBe('note****')
  })

  it('leaves the body alone when the transform declines', async () => {
    const markup = harness('note', [0, 4])
    markup.applySelectionEdit(() => null)
    expect(markup.text.value).toBe('note')
    await nextTick()
    expect(markup.node.focus).not.toHaveBeenCalled()
  })

  it('does nothing at all without a textarea to read', () => {
    const text = ref('note')
    const { applySelectionEdit } = useTextareaMarkup(ref(null), text)
    expect(() => {
      applySelectionEdit(() => ({ text: 'x', start: 0, end: 1 }))
    }).not.toThrow()
    expect(text.value).toBe('note')
  })

  // A textarea that has never been focused reports no selection at all.
  it('falls back to the end of the body when the element reports no selection', () => {
    const text = ref('note')
    const node: TextareaLike = {
      selectionStart: null,
      selectionEnd: null,
      focus: ignore,
      setSelectionRange: ignore
    }
    const { applySelectionEdit } = useTextareaMarkup(ref(node), text)
    const offered: Marked[] = []
    applySelectionEdit((marked) => {
      offered.push(marked)
      return bold(marked)
    })
    expect(offered.map((marked) => [marked.start, marked.end])).toEqual([[4, 4]])
    expect(text.value).toBe('note****')
  })

  it('sets the caret only after the body has been written', () => {
    const markup = harness('release notes', [0, 7])
    markup.applySelectionEdit(bold)
    expect(markup.node.setSelectionRange).not.toHaveBeenCalled()
  })
})
