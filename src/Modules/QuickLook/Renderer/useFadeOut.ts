import { type Ref, ref } from 'vue'

// The card fades before the system hides it: the window is transparent,
// so it goes smoothly instead of blinking out.
const CLOSE_ANIM_MS = 160

export function useFadeOut(hide: () => void): { isClosing: Ref<boolean>; animateOut: () => void } {
  const isClosing = ref(false)
  return {
    isClosing,
    animateOut: (): void => {
      if (isClosing.value) return
      isClosing.value = true
      setTimeout(() => {
        hide()
        isClosing.value = false
      }, CLOSE_ANIM_MS)
    }
  }
}
