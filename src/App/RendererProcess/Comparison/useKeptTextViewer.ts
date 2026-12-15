import { type ComputedRef, computed, ref, watch } from 'vue'
import { useMergeStore } from '../Merge/useMergeStore'
import { useDiffStore } from './useDiffStore'

// Whether the text comparison is mounted: while it is in front, and,
// hidden, while a snippet tab stands in front of it. Read from what was
// drawn last, since a switch of tab swaps the comparison out in the same
// tick it brings the snippet forward.
export function useKeptTextViewer(snippetInFront: () => unknown): ComputedRef<boolean> {
  const store = useDiffStore()
  const merge = useMergeStore()
  const isTextInFront = (): boolean =>
    !snippetInFront() &&
    !merge.isOpen &&
    store.mode !== 'paste' &&
    store.isReady() &&
    store.comparableKind() === 'text'
  const wasKept = ref(false)
  const isKept = computed(() => isTextInFront() || (!!snippetInFront() && wasKept.value))
  watch(
    isKept,
    (isNowKept) => {
      wasKept.value = isNowKept
    },
    { flush: 'post', immediate: true }
  )
  return isKept
}
