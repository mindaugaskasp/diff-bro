import { type ComputedRef, type Ref, computed } from 'vue'
import type { Nearby } from './Nearby'

interface Picked {
  readonly selected: Readonly<Ref<readonly string[]>>
}

export interface ShareNetwork {
  // Whether sending over the network is offered at all.
  readonly isOffered: ComputedRef<boolean>
  // Who can be reached, or null when the network is not offered.
  readonly reachable: ComputedRef<ReadonlySet<string> | null>
  // Everyone picked can be sent to now.
  readonly isEveryoneReachable: ComputedRef<boolean>
  // The catalogue key of the note under the picker, or null.
  readonly noteKey: ComputedRef<string | null>
}

// Who of the people picked can be reached. Being offline gates the way a
// diff travels, never who may be picked. A snippet goes no other way, so the
// network is always offered for one.
export function useShareNetwork(
  ...[picker, isSnippet, lan]: [Picked, () => boolean, Nearby]
): ShareNetwork {
  const isOffered = computed(() => lan.isEnabled || isSnippet())
  const reachable = computed(() => (isOffered.value ? lan.reachable() : null))
  const isEveryoneReachable = computed(() => {
    const within = reachable.value
    return within !== null && picker.selected.value.every((print) => within.has(print))
  })
  const noteKey = computed(() => (isOffered.value && !lan.isOnline ? 'lan.share.noNetwork' : null))
  return { isOffered, reachable, isEveryoneReachable, noteKey }
}
