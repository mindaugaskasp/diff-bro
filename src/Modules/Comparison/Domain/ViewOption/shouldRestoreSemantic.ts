import type { ComparisonView } from './ComparisonView'
import { recordOf } from '../Record/recordOf'
import { shouldOpenSemantic } from './shouldOpenSemantic'

// Whether a restored snapshot opens in its semantic view: as it recorded,
// or, where it recorded nothing, as its files ask.
export function shouldRestoreSemantic(
  payload: unknown,
  view: ComparisonView | null | undefined
): boolean {
  const recorded = recordOf(payload)['semanticView']
  return typeof recorded === 'boolean' ? recorded : shouldOpenSemantic(view)
}
