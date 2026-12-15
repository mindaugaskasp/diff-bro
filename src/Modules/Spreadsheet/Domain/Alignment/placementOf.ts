import type { SuffixTable } from './SuffixTable'

export interface Placement {
  // The right entry the left one matches, or the one it is dropped before.
  readonly until: number
  readonly isMatch: boolean
}

// On a tie the left entry is dropped first.
export function placementOf(table: SuffixTable, place: number, from: number): Placement {
  for (let next = from; next < table.right.length; next++) {
    if (table.left[place] === table.right[next]) return { until: next, isMatch: true }
    const below = table.lengthAt(place + 1, next)
    if (below >= table.lengthAt(place, next + 1)) return { until: next, isMatch: false }
  }
  return { until: table.right.length, isMatch: false }
}
