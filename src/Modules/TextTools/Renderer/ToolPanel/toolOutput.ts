import { TOOL_OUTPUT_OFFER } from './toolOutputOffer'

export interface ToolOutput {
  readonly text: string
  readonly language: string
}

// Read when asked, so it follows the panel's state and is never a snapshot of it.
export function toolOutput(): ToolOutput | null {
  const offer = TOOL_OUTPUT_OFFER.value
  const text = offer?.read() ?? ''
  return offer && text.trim() !== '' ? { text, language: offer.language() } : null
}
