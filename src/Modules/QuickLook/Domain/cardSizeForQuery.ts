import type { CardSize } from './CardSize'

const MOST_FIT_ROWS = 6

// Grows to fit and never shrinks under the reader; only an emptied field collapses it.
export function cardSizeForQuery(
  current: CardSize,
  query: { rows: number; isEmpty: boolean }
): CardSize {
  if (query.isEmpty) return { kind: 'bare' }
  if (current.kind === 'full') return current
  const grown = current.kind === 'fit' ? current.rows : 0
  return { kind: 'fit', rows: Math.max(grown, Math.min(query.rows, MOST_FIT_ROWS)) }
}
