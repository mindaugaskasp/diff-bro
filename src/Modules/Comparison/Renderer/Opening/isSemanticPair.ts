import { shouldOpenSemantic } from '../../Domain/ViewOption/shouldOpenSemantic'
import type { ComparisonSelf } from '../ComparisonStore/ComparisonStore'

// Whether the pair just loaded opens in the view it is for.
export function isSemanticPair(self: ComparisonSelf): boolean {
  return shouldOpenSemantic({
    canCompareDiagram: self.canCompareDiagram(),
    canCompareDeps: self.canCompareDeps(),
    delimitedFormat: self.delimitedFormat()
  })
}
