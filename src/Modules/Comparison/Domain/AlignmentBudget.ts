// What one alignment may spend, and whether it had to settle for less.
export interface AlignmentBudget {
  // Cells of an exact table worth spending on one region.
  readonly lcsCells: number
  // Runs still affordable, counting the ones already queued: without that,
  // one split can queue a million parts that no later check will refuse.
  readonly runsLeft: () => number
  // A region was neither anchorable nor affordable, and is aligned by row.
  isApproximate: boolean
}
