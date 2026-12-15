import { type Ref, onBeforeUnmount, ref } from 'vue'

// Two-step confirm: the first press arms, a second within the window runs
// it. It disarms itself, so a stale armed button cannot fire later.
export function useArmedAction(
  run: () => void,
  windowMs = 3000
): { armed: Ref<boolean>; trigger: () => void } {
  const armed = ref(false)
  const timer = { id: 0 }
  const trigger = (): void => {
    if (!armed.value) {
      armed.value = true
      timer.id = window.setTimeout(() => {
        armed.value = false
      }, windowMs)
      return
    }
    window.clearTimeout(timer.id)
    armed.value = false
    run()
  }
  onBeforeUnmount(() => {
    window.clearTimeout(timer.id)
  })
  return { armed, trigger }
}
