import { type ComputedRef, type Ref, computed, ref, watch } from 'vue'
import type { Nearby } from './Nearby'

interface Picked {
  readonly selected: Ref<string[]>
  toggle(fingerprint: string): void
}

export interface ShareNetwork {
  // Whether sending over the network is offered at all.
  readonly isOffered: ComputedRef<boolean>
  // Who can be reached, or null when the network is not offered.
  readonly reachable: ComputedRef<ReadonlySet<string> | null>
  // The catalogue key of the note under the picker, or null.
  readonly noteKey: ComputedRef<string | null>
}

// Who of the people picked can be reached. Someone who drops off the network
// is unpicked, and the dialog says so once no one picked is left. A snippet
// goes no other way, so the network is always offered for one.
export function useShareNetwork(
  ...[picker, isSnippet, lan]: [Picked, () => boolean, Nearby]
): ShareNetwork {
  const hasDropped = ref(false)
  const isOffered = computed(() => lan.isEnabled || isSnippet())
  const reachable = computed(() => (isOffered.value ? lan.reachable() : null))
  let isOpened = false
  const unpickUnreachable = (within: ReadonlySet<string> | null): void => {
    const gone = within ? picker.selected.value.filter((print) => !within.has(print)) : []
    for (const print of gone) picker.toggle(print)
    if (isOpened && gone.length > 0) hasDropped.value = true
    isOpened = true
  }
  watch(reachable, unpickUnreachable, { immediate: true })
  watch(
    () => picker.selected.value.length,
    (count) => {
      if (count > 0) hasDropped.value = false
    }
  )
  const noteKey = computed(() => {
    if (!isOffered.value) return null
    if (!lan.isOnline) return 'lan.share.noNetwork'
    return hasDropped.value && picker.selected.value.length === 0 ? 'lan.share.dropped' : null
  })
  return { isOffered, reachable, noteKey }
}
