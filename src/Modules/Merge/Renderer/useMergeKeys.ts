import { onBeforeUnmount, onMounted } from 'vue'
import { bindMergeKeys } from './bindMergeKeys'

// A merge can be worked through without leaving the keyboard.
export function useMergeKeys(step: (delta: number) => void): void {
  let unbind: (() => void) | null = null
  onMounted(() => {
    unbind = bindMergeKeys(step)
  })
  onBeforeUnmount(() => {
    unbind?.()
  })
}
