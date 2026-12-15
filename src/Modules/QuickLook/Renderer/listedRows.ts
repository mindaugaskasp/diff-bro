import { rankedMatches } from '../../../Shared/Ui/Search/rankedMatches'
import type { Listing } from '../Domain/Listing'
import type { QuickLookRow } from '../Domain/QuickLookRow'
import { shelfRows } from '../Domain/shelfRows'
import { foldHeader } from '../Domain/foldHeader'

// The list while typing. The row that creates is last, so the selection
// stays on the best match.
function searchRows(named: string, listing: Listing): QuickLookRow[] {
  const tools = listing.matchedTools
  return [
    ...(tools.length > 0 ? [foldHeader('tools', tools.length, 'quickLook.toolsHeader')] : []),
    ...(listing.isToolsOpen ? tools : []),
    ...rankedMatches(named, listing.snippets),
    ...(listing.isLibraryUnreadable === true
      ? []
      : [{ kind: 'create' as const, id: '__create__', name: named }])
  ]
}

// Every row the launcher lists, in order. Typing ranks by match alone: a
// pin earns nothing, so the best match is always the first row.
export function listedRows(listing: Listing): QuickLookRow[] {
  const named = (typeof listing.query === 'string' ? listing.query : '').trim()
  return named === '' ? shelfRows(listing) : searchRows(named, listing)
}
