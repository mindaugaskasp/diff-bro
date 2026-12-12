import type { ComparisonState } from './ComparisonState'

// Whether anything was typed or dropped into the two inputs.
export function hasPasted(state: ComparisonState): boolean {
  const hasText = state.pasteLeft !== '' || state.pasteRight !== ''
  return hasText || state.pasteLeftFile !== null || state.pasteRightFile !== null
}
