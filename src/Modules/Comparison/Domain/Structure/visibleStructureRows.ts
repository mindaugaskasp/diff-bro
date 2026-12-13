import type { TreeRow } from './TreeRow'

// A changed row's path and those of its ancestors not yet kept.
function pathsAbove(
  ...[row, parents, kept]: [TreeRow, ReadonlyMap<string | null, string | null>, Set<string | null>]
): void {
  kept.add(row.path)
  let path = row.parent
  while (path !== null && !kept.has(path)) {
    kept.add(path)
    path = parents.get(path) ?? null
  }
}

// The rows worth showing: all of them, or what changed with the ancestors
// that place it. Ancestors are followed through the parent and not by
// splitting the path, so a key holding the separator pulls in no stranger.
export function visibleStructureRows(rows: TreeRow[], shouldShowAll: boolean): TreeRow[] {
  if (shouldShowAll) return rows
  const parents = new Map(rows.map((row) => [row.path, row.parent]))
  const kept = new Set<string | null>()
  for (const row of rows) {
    if (row.status !== 'same') pathsAbove(row, parents, kept)
  }
  return rows.filter((row) => kept.has(row.path))
}
