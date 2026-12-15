import { type Ref, ref, watch } from 'vue'

// Toggled back this soon, the second toggle cuts rather than animating twice.
const REPEAT_MS = 400

// True while the latest flip of `flag` came hard on the heels of the one before.
export function useSnapOnRepeat(flag: () => boolean): Ref<boolean> {
  const isSnapping = ref(false)
  let flippedAt = Number.NEGATIVE_INFINITY
  watch(flag, () => {
    const now = performance.now()
    isSnapping.value = now - flippedAt < REPEAT_MS
    flippedAt = now
  })
  return isSnapping
}
