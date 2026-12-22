import { hasMatchingTag } from '../../../Modules/Snippets/renderer'
import { sidebarRecent } from '../../../Shared/Ui/Sidebar/sidebarRecent'
import { homeEntryTile } from './homeEntryTile'
import { homeEntryWords } from './homeEntryWords'
import type { HomeEntryTile } from './HomeTile'
import { isHomeMatch } from './isHomeMatch'
import type { HomeEntry } from './HomeEntry'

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
  // The sidebar's # scope; none lists every tag.
  readonly tags: readonly string[]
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

const EVERY_ROW = { limit: Number.POSITIVE_INFINITY }

// The latest diffs and snippets that are not pinned, by local day. A search or
// a # scope reads the whole library, not the latest few.
export function homeRecent(sources: RecentSources): RecentDay[] {
  const isScoped = (entry: Kept): boolean => hasMatchingTag(entry.tags, sources.tags)
  const isSearching = sources.query !== '' || sources.tags.length > 0
  const days = sidebarRecent<Kept>({
    diffs: sources.diffs
      .filter(isScoped)
      .filter((entry) => !sources.pinned.has(`${entry.from ? 'received' : 'diff'}-${entry.id}`)),
    snippets: sources.snippets
      .map(keptOf)
      .filter(isScoped)
      .filter((entry) => !sources.pinned.has(`snippet-${entry.id}`)),
    now: sources.now,
    ...(isSearching ? EVERY_ROW : {})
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
