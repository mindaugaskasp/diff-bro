import type { QuickLookRow } from './QuickLookRow'

const RECENTLY_EDITED_ROWS = 3

export function recentlyEdited(rows: readonly QuickLookRow[]): QuickLookRow[] {
  return rows
    .toSorted((first, second) => (second.updatedAt ?? 0) - (first.updatedAt ?? 0))
    .slice(0, RECENTLY_EDITED_ROWS)
}
