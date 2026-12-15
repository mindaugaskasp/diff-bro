import type { ChangeStats, RowEntry } from './SheetDiff'

export function totalsOf(rows: readonly RowEntry[]): { stats: ChangeStats; changes: number } {
  const count = (status: RowEntry['status']): number =>
    rows.filter((row) => row.status === status).length
  const stats = { changed: count('changed'), added: count('added'), removed: count('removed') }
  return { stats, changes: stats.changed + stats.added + stats.removed }
}
