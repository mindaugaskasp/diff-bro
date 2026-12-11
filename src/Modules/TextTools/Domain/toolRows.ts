import type { StoredIds } from './StoredIds'
import type { Tool } from './Tool'
import { TOOLS } from './tools'

export type ToolRow = Tool & { readonly isPinned: boolean }

// Pinned first, then the rest, both in registry order. Recency never decides a
// position, so a row cannot move as a side effect of being used.
export function toolRows(pinnedIds: StoredIds, limit = TOOLS.length): ToolRow[] {
  const pinned = new Set(pinnedIds ?? [])
  const rows = TOOLS.map((tool) => ({ ...tool, isPinned: pinned.has(tool.id) }))
  return [...rows.filter((row) => row.isPinned), ...rows.filter((row) => !row.isPinned)].slice(
    0,
    limit
  )
}
