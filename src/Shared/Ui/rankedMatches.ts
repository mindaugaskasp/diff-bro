import { matchScore } from './matchScore'
import { NO_MATCH } from './noMatch'
import type { Searchable } from './Searchable'

// The rows a query finds, best first; ties keep the order they came in.
export function rankedMatches<TRow extends Searchable>(
  query: unknown,
  rows: readonly TRow[] | null | undefined
): TRow[] {
  const scored = (rows ?? [])
    .map((row, index) => ({ row, index, score: matchScore(query, row) }))
    .filter((match) => match.score < NO_MATCH)
  return scored
    .toSorted((first, second) => first.score - second.score || first.index - second.index)
    .map((match) => match.row)
}
