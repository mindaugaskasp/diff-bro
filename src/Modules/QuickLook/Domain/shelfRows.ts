import type { Listing } from './Listing'
import type { QuickLookRow } from './QuickLookRow'
import { toolsHeader } from './toolsHeader'

const RECENT_TOOL_ROWS = 3
const LABEL_KEYS = {
  pinned: 'quickLook.pinned',
  recent: 'quickLook.recent',
  tools: 'quickLook.toolsHeader'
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
  const recent = recentToolRows(listing)
  const nameKey = recent.length > 0 ? 'quickLook.allTools' : 'quickLook.toolsHeader'
  return [
    ...under('tools', recent),
    toolsHeader(tools.length, nameKey),
    ...(listing.isToolsOpen ? tools : [])
  ]
}

// The list with nothing typed: the pinned snippets, then the rest, each
// under its label, then the tools.
export function shelfRows(listing: Listing): QuickLookRow[] {
  return [
    ...under(
      'pinned',
      listing.snippets.filter((row) => row.isFavorite === true)
    ),
    ...under(
      'recent',
      listing.snippets.filter((row) => row.isFavorite !== true)
    ),
    ...toolRows(listing)
  ]
}
