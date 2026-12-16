import { sidebarRecent } from '../../../Shared/Ui/Sidebar/sidebarRecent'
import { type HomeEntry, homeEntryTile } from './homeEntryTile'
import type { HomeEntryKind, HomeTile } from './HomeTile'
import { isHomeMatch } from './isHomeMatch'

interface Dated {
  readonly createdAt?: number
  readonly updatedAt?: number
}

type Kept = HomeEntry & {
  readonly id: string
  readonly createdAt: number
  readonly updatedAt?: number
  readonly from?: string | null
}

interface RecentSources {
  readonly diffs: readonly Kept[]
  readonly snippets: readonly (HomeEntry & Dated)[]
  readonly now: number
  readonly query: string
}

export type RecentTile = HomeTile & {
  readonly kind: HomeEntryKind
  readonly formatKey: string
  readonly at: number
}

export interface RecentDay {
  readonly key: string
  readonly labelKey: string
  readonly tiles: RecentTile[]
}

const keptOf = (entry: HomeEntry & Dated): Kept => ({
  ...entry,
  id: entry.id ?? '',
  createdAt: entry.createdAt ?? 0
})

// The latest diffs and snippets by local day, under Home's search.
export function homeRecent(sources: RecentSources): RecentDay[] {
  const days = sidebarRecent<Kept>({
    diffs: sources.diffs,
    snippets: sources.snippets.map(keptOf),
    now: sources.now
  })
  return days
    .map((day) => ({
      key: day.key,
      labelKey: day.labelKey,
      tiles: day.items
        .map((row) => ({ ...homeEntryTile(row.kind, row.entry), at: row.at }))
        .filter((tile) => isHomeMatch(tile.name, sources.query))
    }))
    .filter((day) => day.tiles.length > 0)
}
