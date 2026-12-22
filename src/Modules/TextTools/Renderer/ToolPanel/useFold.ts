import { type ComputedRef, type Ref, computed, ref } from 'vue'

interface Fold {
  readonly isOpen: Ref<boolean>
  readonly rowAttrs: ComputedRef<Readonly<Record<string, string | number | boolean>>>
  readonly toggle: () => void
  readonly onKeydown: (pressed: KeyboardEvent) => void
}

// A tree row that folds: a click or Enter or Space flips it, the right arrow
// opens it and the left one closes it. A row with nothing under it is inert.
export function useFold(start: { isFoldable: () => boolean; isOpen: boolean }): Fold {
  const isOpen = ref(start.isOpen)
  const toggle = (): void => {
    if (start.isFoldable()) isOpen.value = !isOpen.value
  }
  const turns: Readonly<Record<string, () => void>> = {
    ['Enter']: toggle,
    [' ']: toggle,
    ['ArrowRight']: () => {
      isOpen.value = true
    },
    ['ArrowLeft']: () => {
      isOpen.value = false
    }
  }
  return {
    isOpen,
    rowAttrs: computed(() =>
      start.isFoldable() ? { role: 'button', tabindex: 0, 'aria-expanded': isOpen.value } : {}
    ),
    toggle,
    onKeydown: (pressed): void => {
      const turn = turns[pressed.key]
      if (turn === undefined || !start.isFoldable()) return
      pressed.preventDefault()
      turn()
    }
  }
}
