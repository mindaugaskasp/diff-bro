import { type ComputedRef, computed, onBeforeUnmount, ref } from 'vue'
import { countdownText } from '../Domain/Pairing/countdownText'

const TICK_MS = 250

// The time left until a moment, as it counts down on screen.
export function useCountdown(expiresAt: () => number): ComputedRef<string> {
  const now = ref(Date.now())
  const timer = setInterval(() => {
    now.value = Date.now()
  }, TICK_MS)
  onBeforeUnmount(() => {
    clearInterval(timer)
  })
  return computed(() => countdownText(expiresAt(), now.value))
}
