import { TOOL_OUTPUT_OFFER } from './toolOutputOffer'

// For a test: no panel is mounted between cases to take its offer back.
export function clearToolOutput(): void {
  TOOL_OUTPUT_OFFER.value = null
}
