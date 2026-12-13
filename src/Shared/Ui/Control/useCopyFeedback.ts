import { type Ref, onScopeDispose, ref } from 'vue'

export interface CopyFeedback {
  // False, or what was last copied: true, or the mark its flash was given.
  readonly copied: Ref<string | boolean>
  readonly flash: (mark?: string | true) => void
  readonly cancel: () => void
}

const DEFAULT_DURATION_MS = 1200

// A passing "Copied" acknowledgement at the click. A mark lets a panel with
// several copy buttons show the tick on the one that was pressed.
export function useCopyFeedback(duration = DEFAULT_DURATION_MS): CopyFeedback {
  const copied = ref<string | boolean>(false)
  let timer: ReturnType<typeof setTimeout> | null = null

  const stopTimer = (): void => {
    if (timer !== null) clearTimeout(timer)
    timer = null
  }
  // A repeat click restarts the timer; it never stacks a second one.
  const flash = (mark: string | true = true): void => {
    copied.value = mark
    stopTimer()
    timer = setTimeout(() => {
      copied.value = false
      timer = null
    }, duration)
  }
  const cancel = (): void => {
    stopTimer()
    copied.value = false
  }

  // A row can unmount in the middle of a flash.
  onScopeDispose(stopTimer)

  return { copied, flash, cancel }
}
