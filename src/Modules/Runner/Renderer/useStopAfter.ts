import { type ComputedRef, computed } from 'vue'
import { stopAfterFrom } from '../Domain/Setting/stopAfterFrom'
import type { FieldOf } from './useProgramField'

export interface StopAfter {
  readonly minutes: ComputedRef<number | null>
  readonly commit: (event: Event) => void
}

// Whole minutes go to main; anything else puts back what main holds.
export function useStopAfter({ store, language, status }: FieldOf): StopAfter {
  const minutes = computed(() => status.value?.stopAfterMinutes ?? null)
  const commit = (event: Event): void => {
    const input = event.target
    if (!(input instanceof HTMLInputElement)) return
    const typed = stopAfterFrom(input.value)
    if (typed === null || typed === minutes.value) input.value = String(minutes.value ?? '')
    else void store.setStopAfter(language, typed)
  }
  return { minutes, commit }
}
