import { type Ref, ref } from 'vue'

// The card fades before the system hides it: the window is transparent,
// so it goes smoothly instead of blinking out.
const CLOSE_ANIM_MS = 160

export interface FadeOut {
  readonly isClosing: Ref<boolean>
  // A second fade while one runs is ignored.
  readonly fadeOutThen: (exit: () => void) => void
  readonly reset: () => void
}

// It stays faded until the next summons resets it: Windows shows a hidden
// window's last frame again on its next show, so that frame is the empty one.
export function useFadeOut(): FadeOut {
  const isClosing = ref(false)
  const held: { exit: ReturnType<typeof setTimeout> | undefined } = { exit: undefined }
  return {
    isClosing,
    fadeOutThen: (exit): void => {
      if (isClosing.value) return
      isClosing.value = true
      held.exit = setTimeout(exit, CLOSE_ANIM_MS)
    },
    reset: (): void => {
      clearTimeout(held.exit)
      isClosing.value = false
    }
  }
}
