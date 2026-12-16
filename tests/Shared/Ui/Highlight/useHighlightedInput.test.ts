import { describe, expect, it } from 'vitest'
import { type Ref, ref } from 'vue'
import {
  type HighlightedInput,
  ZWSP,
  useHighlightedInput
} from '../../../../src/Shared/Ui/Highlight/useHighlightedInput'

function inputOf(
  body: string | null = '',
  languageId = 'sql'
): { text: Ref<string | null>; input: HighlightedInput } {
  const text = ref(body)
  return { text, input: useHighlightedInput({ text, language: ref(languageId) }) }
}

const BLANK = [{ text: ZWSP, role: '' }]

// The overlay only works while both layers agree on where every line sits. Each
// case here is one way they were found to drift.
describe('useHighlightedInput', () => {
  it('tokenizes the body into the shared syntax roles', () => {
    const { input } = inputOf('SELECT id FROM t;')
    expect(input.lines.value).toHaveLength(1)
    expect(input.lines.value[0]?.some((span) => span.role === 'keyword')).toBe(true)
  })

  it('gives one line for each textarea line', () => {
    expect(inputOf('a\nb\nc', 'plaintext').input.lines.value).toHaveLength(3)
  })

  // A textarea ending in \n shows an empty last line; an empty div has no height.
  it('keeps a blank line occupying a box, wherever it is', () => {
    expect(inputOf('a\n', 'plaintext').input.lines.value).toEqual([
      [{ text: 'a', role: '' }],
      BLANK
    ])
    expect(inputOf('a\n\nb', 'plaintext').input.lines.value[1]).toEqual(BLANK)
    expect(inputOf('', 'plaintext').input.lines.value).toEqual([BLANK])
    expect(inputOf(null).input.lines.value).toEqual([BLANK])
  })

  it('never loses or invents a character of the body', () => {
    const body = "SELECT 'x'\nFROM t\n  WHERE a = 1;"
    const rebuilt = inputOf(body)
      .input.lines.value.map((spans) => spans.map((span) => span.text).join(''))
      .join('\n')
    expect(rebuilt).toBe(body)
  })

  it('mirrors both scroll axes onto the overlay', () => {
    const { input } = inputOf('SELECT 1;')
    input.textareaEl.value = document.createElement('textarea')
    input.overlayEl.value = document.createElement('pre')
    input.textareaEl.value.scrollTop = 42
    input.textareaEl.value.scrollLeft = 17
    input.onScroll()
    expect(input.overlayEl.value.scrollTop).toBe(42)
    expect(input.overlayEl.value.scrollLeft).toBe(17)
  })

  it('survives a scroll before either element is mounted, and syncs once both are', () => {
    const { input } = inputOf()
    input.onScroll()
    const textarea = document.createElement('textarea')
    input.textareaEl.value = textarea
    input.onScroll()
    input.overlayEl.value = document.createElement('div')
    textarea.scrollTop = 9
    input.onScroll()
    expect(input.overlayEl.value.scrollTop).toBe(9)
  })

  // Transparent text makes a composition invisible until it commits.
  it('drops the colour while composing and restores it after', () => {
    const { input } = inputOf('SELECT 1;')
    expect(input.isPlain.value).toBe(false)
    input.onCompositionStart()
    expect(input.isPlain.value).toBe(true)
    expect(input.lines.value).toEqual([])
    input.onCompositionEnd()
    expect(input.isPlain.value).toBe(false)
    expect(input.lines.value).toHaveLength(1)
  })

  it('stops tokenizing a body past the cap', () => {
    const { input, text } = inputOf('x'.repeat(20_000), 'plaintext')
    expect([input.isPlain.value, input.isPastCap.value]).toEqual([false, false])
    text.value = 'x'.repeat(20_001)
    expect([input.isPlain.value, input.isPastCap.value]).toEqual([true, true])
    expect(input.lines.value).toEqual([])
  })

  it('paints nothing for plain text, so prose is not speckled', () => {
    const { input } = inputOf('just some notes', 'plaintext')
    expect(input.lines.value[0]?.every((span) => span.role === '')).toBe(true)
  })
})
