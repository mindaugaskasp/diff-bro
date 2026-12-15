import { type Ref, ref } from 'vue'

// The card fades before the system hides it: the window is transparent,
// so it goes smoothly instead of blinking out.
const CLOSE_ANIM_MS = 160
// Under reduced motion the fade is instant, but the hide still waits one
// frame so the frame Windows keeps for the next show is the empty one.
const REDUCED_EXIT_MS = 20

export interface FadeOut {
  readonly isClosing: Ref<boolean>
  // A second fade while one runs is ignored.
  readonly fadeOutThen: (exit: () => void) => void
  readonly reset: () => void
}

// Asked at each hide, so a change in System Settings counts at once; a
// window that cannot be asked, as a test's may be, has motion.
function isMotionReduced(): boolean {
  const media: unknown = Reflect.get(window, 'matchMedia')
  if (typeof media !== 'function') return false
  const answer: unknown = Reflect.apply(media, window, ['(prefers-reduced-motion: reduce)'])
  return typeof answer === 'object' && answer !== null && Reflect.get(answer, 'matches') === true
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
      held.exit = setTimeout(exit, isMotionReduced() ? REDUCED_EXIT_MS : CLOSE_ANIM_MS)
    },
    reset: (): void => {
      clearTimeout(held.exit)
      isClosing.value = false
    }
  }
}
