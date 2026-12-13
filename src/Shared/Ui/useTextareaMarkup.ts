import { type Ref, nextTick } from 'vue'

interface MarkupField {
  readonly selectionStart: number | null
  readonly selectionEnd: number | null
  focus: () => void
  setSelectionRange: (start: number, end: number) => void
}

interface Marked {
  readonly text: string
  readonly start: number
  readonly end: number
}

// The formatting toolbar's other half, for a plain textarea: the launcher
// writes into one, as Monaco would cost the instant summon.
export function useTextareaMarkup(
  field: Readonly<Ref<MarkupField | null>>,
  text: Ref<string>
): { applySelectionEdit: (transform: (marked: Marked) => Marked | null) => void } {
  const applySelectionEdit = (transform: (marked: Marked) => Marked | null): void => {
    const node = field.value
    if (!node) return
    const end = text.value.length
    const next = transform({
      text: text.value,
      start: node.selectionStart ?? end,
      end: node.selectionEnd ?? end
    })
    if (!next) return
    Object.assign(text, { value: next.text })
    // The caret goes inside what was wrapped, once the bound text reaches
    // the field, or the range lands in the old string.
    void nextTick(() => {
      node.focus()
      node.setSelectionRange(next.start, next.end)
    })
  }
  return { applySelectionEdit }
}
