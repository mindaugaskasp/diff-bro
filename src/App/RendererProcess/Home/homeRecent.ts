import { sidebarRecent } from '../../../Shared/Ui/Sidebar/sidebarRecent'
import { type HomeEntry, homeEntryTile } from './homeEntryTile'
import { homeEntryWords } from './homeEntryWords'
import type { HomeEntryTile } from './HomeTile'
import { isHomeMatch } from './isHomeMatch'

type Kept = HomeEntry & {
  readonly id: string
  readonly createdAt: number
  readonly from?: string | null
}

interface RecentSources {
  readonly diffs: readonly Kept[]
  readonly snippets: readonly HomeEntry[]
  readonly now: number
  readonly query: string
  // The `kind-id` of each row Home already lists under Pinned.
  readonly pinned: ReadonlySet<string>
  readonly translate: (key: string) => string
}

export interface RecentDay {
  readonly key: string
  readonly labelKey: string
  readonly tiles: HomeEntryTile[]
}

const keptOf = (entry: HomeEntry): Kept => ({
  ...entry,
  id: entry.id ?? '',
  createdAt: entry.createdAt ?? 0
})

// The latest diffs and snippets that are not pinned, by local day, under Home's search.
export function homeRecent(sources: RecentSources): RecentDay[] {
  const days = sidebarRecent<Kept>({
    diffs: sources.diffs.filter(
      (entry) => !sources.pinned.has(`${entry.from ? 'received' : 'diff'}-${entry.id}`)
    ),
    snippets: sources.snippets
      .map(keptOf)
      .filter((entry) => !sources.pinned.has(`snippet-${entry.id}`)),
    now: sources.now
  })
  return days
    .map((day) => ({
      key: day.key,
      labelKey: day.labelKey,
      tiles: day.items
        .map((row) => homeEntryTile(row.kind, row.entry))
        .filter((tile) => isHomeMatch(homeEntryWords(tile, sources.translate), sources.query))
    }))
    .filter((day) => day.tiles.length > 0)
}
