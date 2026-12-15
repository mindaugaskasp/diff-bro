import { onActivated, onBeforeUnmount, onDeactivated, onMounted } from 'vue'
import { type OutputOffer, TOOL_OUTPUT_OFFER } from './toolOutputOffer'

// A stale offer would let the next tool save this one's output, so a kept-alive panel re-offers.
export function offerToolOutput(read: () => string, language: () => string): void {
  const offer: OutputOffer = { read, language }
  const give = (): void => {
    TOOL_OUTPUT_OFFER.value = offer
  }
  const takeBack = (): void => {
    if (TOOL_OUTPUT_OFFER.value === offer) TOOL_OUTPUT_OFFER.value = null
  }
  onMounted(give)
  onActivated(give)
  onDeactivated(takeBack)
  onBeforeUnmount(takeBack)
}
