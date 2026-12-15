import { onBeforeUnmount, onMounted } from 'vue'
import { TOOL_OUTPUT_OFFER } from './toolOutputOffer'

// Offers this panel's output for as long as it is mounted. Taking it back on
// unmount is the point: a stale offer would let the next tool save this one's output.
export function offerToolOutput(read: () => string, language: () => string): void {
  onMounted(() => {
    TOOL_OUTPUT_OFFER.value = { read, language }
  })
  onBeforeUnmount(() => {
    TOOL_OUTPUT_OFFER.value = null
  })
}
