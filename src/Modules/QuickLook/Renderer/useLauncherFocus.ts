import { type Ref, nextTick, watch } from 'vue'

interface SearchBand {
  focus: () => void
  // Takes the keyboard back without selecting what was typed.
  reclaim: () => void
}

interface Holding {
  readonly input: Readonly<Ref<SearchBand | null>>
  readonly composeEl: Readonly<Ref<{ focus: () => void } | null>>
  readonly isComposing: Readonly<Ref<boolean>>
  readonly convertTool: Readonly<Ref<unknown>>
}

const FIELDS = 'input, textarea, select, [contenteditable]'

// The element clicked, by the one thing asked of it.
const isInField = (target: unknown): boolean => {
  const closest: unknown =
    typeof target === 'object' && target !== null ? Reflect.get(target, 'closest') : undefined
  return typeof closest === 'function' && Reflect.apply(closest, target, [FIELDS]) !== null
}

// Who holds the keyboard in the launcher. The keys hang off the search
// band, so any control that takes the focus stops the arrows: the band
// takes it back, unless the sheet or a tool holds it, or a field was
// clicked.
export function useLauncherFocus(holding: Holding): {
  focusInput: () => void
  reclaimKeyboard: (clicked: { readonly target: unknown }) => void
} {
  const focusInput = (): void => holding.input.value?.focus()
  watch(holding.convertTool, (tool) => {
    if (tool === null) void nextTick(focusInput)
  })
  watch(holding.isComposing, (isOn) => {
    void nextTick(() => {
      if (isOn) holding.composeEl.value?.focus()
      else focusInput()
    })
  })
  return {
    focusInput,
    reclaimKeyboard: (clicked): void => {
      if (holding.isComposing.value || holding.convertTool.value !== null) return
      if (!isInField(clicked.target)) holding.input.value?.reclaim()
    }
  }
}
