// One above the highest rank kept, so the tag last used leads.
export function nextRank(registry: Readonly<Record<string, { readonly rank: number }>>): number {
  const ranks = Object.values(registry).map((tag) => tag.rank)
  return (ranks.length > 0 ? Math.max(...ranks) : 0) + 1
}
