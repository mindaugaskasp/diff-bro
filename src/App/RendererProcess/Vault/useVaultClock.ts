import { onBeforeUnmount, onMounted, watch } from 'vue'
import { countdownClock } from './countdownClock'
import { countdownDelay } from './countdownDelay'

interface Expiring {
  readonly entries: readonly { readonly expiresAt: number | null }[]
  tick: () => void
}

// Wakes when a countdown chip turns over or a diff expires, and not between.
export function useVaultClock(vault: Expiring): void {
  let timer: ReturnType<typeof setTimeout> | undefined
  const wake = (): void => {
    clearTimeout(timer)
    vault.tick()
    const now = Date.now()
    countdownClock.value = now
    const delay = countdownDelay(
      vault.entries.map((diff) => diff.expiresAt),
      now
    )
    timer = delay === null ? undefined : setTimeout(wake, delay)
  }
  onMounted(wake)
  watch(() => vault.entries.map((diff) => diff.expiresAt), wake)
  onBeforeUnmount(() => {
    clearTimeout(timer)
  })
}
