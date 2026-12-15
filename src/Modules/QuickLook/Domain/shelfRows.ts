import { foldHeader } from './foldHeader'
import type { Listing } from './Listing'
import type { QuickLookRow } from './QuickLookRow'
import { recentlyEdited } from './recentlyEdited'
import { startRows } from './startRows'

const RECENT_TOOL_ROWS = 3
const LABEL_KEYS = {
  pinned: 'quickLook.pinned',
  recent: 'quickLook.recentlyEdited',
  tools: 'quickLook.recentTools'
} as const

const label = (id: keyof typeof LABEL_KEYS): QuickLookRow => ({
  kind: 'label',
  id,
  nameKey: LABEL_KEYS[id]
})

const under = (id: keyof typeof LABEL_KEYS, rows: readonly QuickLookRow[]): QuickLookRow[] =>
  rows.length > 0 ? [label(id), ...rows] : []

// A stored id outlives its tool, and a tool is listed once.
function recentToolRows(listing: Listing): QuickLookRow[] {
  return [...new Set(listing.recentTools ?? [])]
    .flatMap((id) => listing.matchedTools.filter((tool) => tool.id === id))
    .slice(0, RECENT_TOOL_ROWS)
    .map((tool) => ({ ...tool, isRecent: true }))
}

function toolRows(listing: Listing): QuickLookRow[] {
  const tools = listing.matchedTools
  if (tools.length === 0) return []
  const nameKey =
    recentToolRows(listing).length > 0 ? 'quickLook.allTools' : 'quickLook.toolsHeader'
  return [foldHeader('tools', tools.length, nameKey), ...(listing.isToolsOpen ? tools : [])]
}

function libraryRows(listing: Listing, rest: readonly QuickLookRow[]): QuickLookRow[] {
  if (rest.length === 0) return []
  return [
    foldHeader('library', rest.length, 'quickLook.library'),
    ...(listing.isLibraryOpen === true ? rest.map((row) => ({ ...row, isFolded: true })) : [])
  ]
}

export function shelfRows(listing: Listing): QuickLookRow[] {
  const unpinned = listing.snippets.filter((row) => row.isFavorite !== true)
  if (listing.snippets.length === 0 || listing.isLibraryUnreadable === true) {
    return startRows(listing)
  }
  const recent = recentlyEdited(unpinned)
  return [
    ...under(
      'pinned',
      listing.snippets.filter((row) => row.isFavorite === true)
    ),
    ...under('recent', recent),
    ...under('tools', recentToolRows(listing)),
    ...libraryRows(
      listing,
      unpinned.filter((row) => !recent.includes(row))
    ),
    ...toolRows(listing)
  ]
}
