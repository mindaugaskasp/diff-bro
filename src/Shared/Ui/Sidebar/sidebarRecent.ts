const DAY_MS = 86_400_000

type Bucket = 'today' | 'yesterday' | 'thisWeek' | 'earlier'

const BUCKETS: readonly Bucket[] = ['today', 'yesterday', 'thisWeek', 'earlier']
const LABEL_KEYS: Readonly<Record<Bucket, string>> = {
  today: 'homePanel.day.today',
  yesterday: 'homePanel.day.yesterday',
  thisWeek: 'homePanel.day.thisWeek',
  earlier: 'homePanel.day.earlier'
}

interface Kept {
  readonly id: string
  readonly name: string
  readonly createdAt: number
  readonly updatedAt?: number | undefined
  readonly from?: unknown
}

export interface RecentRow<TKept extends Kept> {
  readonly kind: 'received' | 'diff' | 'snippet'
  readonly id: string
  readonly name: string
  readonly at: number
  readonly entry: TKept
}

const startOfDay = (stamp: number): number => new Date(stamp).setHours(0, 0, 0, 0)

function bucketOf(time: number, today: number): Bucket {
  if (time >= today) return 'today'
  if (time >= today - DAY_MS) return 'yesterday'
  return time >= today - 6 * DAY_MS ? 'thisWeek' : 'earlier'
}

const rowOf = <TKept extends Kept>(
  kind: RecentRow<TKept>['kind'],
  entry: TKept
): RecentRow<TKept> => ({
  kind,
  id: entry.id,
  name: entry.name,
  at: entry.updatedAt ?? entry.createdAt,
  entry
})

// Diffs and snippets by their last change, newest first, grouped by local
// day. The caller passes only what is live.
export function sidebarRecent<TKept extends Kept>(recent: {
  readonly diffs: readonly TKept[]
  readonly snippets: readonly TKept[]
  readonly now: number
  readonly limit?: number
}): { key: Bucket; labelKey: string; items: RecentRow<TKept>[] }[] {
  const rows = [
    ...recent.diffs.map((entry) => rowOf(entry.from ? 'received' : 'diff', entry)),
    ...recent.snippets.map((entry) => rowOf('snippet', entry))
  ]
    .toSorted((first, second) => second.at - first.at)
    .slice(0, recent.limit ?? 8)
  const today = startOfDay(recent.now)
  return BUCKETS.map((key) => ({
    key,
    labelKey: LABEL_KEYS[key],
    items: rows.filter((row) => bucketOf(row.at, today) === key)
  })).filter((group) => group.items.length > 0)
}
