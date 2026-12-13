import { type Ref, ref } from 'vue'

export interface Busy {
  readonly isBusy: Ref<boolean>
  readonly whileBusy: (work: () => Promise<void>) => Promise<void>
}

// A pane's buttons wait while main works, and come back even when it throws.
export function useBusy(): Busy {
  const isBusy = ref(false)
  const whileBusy = async (work: () => Promise<void>): Promise<void> => {
    isBusy.value = true
    try {
      await work()
    } finally {
      isBusy.value = false
    }
  }
  return { isBusy, whileBusy }
}
