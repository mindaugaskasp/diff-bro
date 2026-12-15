import type { TabLike } from './DiffTab'
import { hasContent } from './hasContent'

// Whether a tab holds nothing worth keeping, so that opening a comparison
// may take it over. A snippet tab never is.
export function isBlank(tab: TabLike): boolean {
  return tab?.kind !== 'snippet' && !hasContent(tab?.snapshot)
}
