import { type ComputedRef, type Ref, computed, ref } from 'vue'
import { miniLines } from './miniLines'
import type { MiniSpan } from './miniSpans'

// An empty <div> has no height, which rides the overlay up a line for every
// blank line in the body. A zero-width space gives the box back without
// shifting a glyph.
export const ZWSP = '​'

// Past this the pane is a wall of text, and re-tokenizing it on every key is felt.
const MAX_CHARS = 20_000

export interface HighlightedInput {
  readonly textareaEl: Ref<HTMLTextAreaElement | null>
  readonly overlayEl: Ref<HTMLElement | null>
  readonly lines: ComputedRef<MiniSpan[][]>
  // No colour: an input method is composing, or the body is past the cap.
  readonly isPlain: ComputedRef<boolean>
  readonly isPastCap: ComputedRef<boolean>
  readonly onScroll: () => void
  readonly onCompositionStart: () => void
  readonly onCompositionEnd: () => void
}

const isBlank = (spans: readonly MiniSpan[]): boolean => spans.length === 1 && spans[0]?.text === ''

type Composing = Pick<HighlightedInput, 'onCompositionStart' | 'onCompositionEnd'>

// Transparent text hides a composition until it commits.
function composition(): Composing & { readonly isComposing: Ref<boolean> } {
  const isComposing = ref(false)
  return {
    isComposing,
    onCompositionStart: (): void => {
      isComposing.value = true
    },
    onCompositionEnd: (): void => {
      isComposing.value = false
    }
  }
}

// Syntax colour behind an editable textarea, which cannot paint coloured runs
// itself: a transparent-text textarea over a <pre> of these lines. The two stay
// registered only while both resolve the same metrics.
export function useHighlightedInput(body: {
  readonly text: Readonly<Ref<string | null | undefined>>
  readonly language: Readonly<Ref<string>>
}): HighlightedInput {
  const textareaEl = ref<HTMLTextAreaElement | null>(null)
  const overlayEl = ref<HTMLElement | null>(null)
  const { isComposing, ...composing } = composition()
  const isPastCap = computed(() => (body.text.value ?? '').length > MAX_CHARS)
  const isPlain = computed(() => isComposing.value || isPastCap.value)
  const lines = computed(() => {
    if (isPlain.value) return []
    return miniLines(body.text.value ?? '', body.language.value).map((spans) =>
      isBlank(spans) ? [{ text: ZWSP, role: '' }] : spans
    )
  })

  const onScroll = (): void => {
    if (!textareaEl.value || !overlayEl.value) return
    overlayEl.value.scrollTop = textareaEl.value.scrollTop
    overlayEl.value.scrollLeft = textareaEl.value.scrollLeft
  }
  return { textareaEl, overlayEl, lines, isPlain, isPastCap, onScroll, ...composing }
}
