// A changed block as the editor reports it; an end of 0 means that side
// has no line in the block.
export interface LineChange {
  readonly originalStartLineNumber: number
  readonly originalEndLineNumber: number
  readonly modifiedStartLineNumber: number
  readonly modifiedEndLineNumber: number
}

const linesOf = (start: number, end: number): number => (end > 0 ? end - start + 1 : 0)

// Lines added and removed, for the toolbar. Null while the editor has yet
// to compare: it compares in a worker, and reading that wait as zero said
// "no changes" for a moment on every comparison opened. No changes at all
// is the real zero.
export function diffLineStats(
  changes: readonly LineChange[] | null | undefined
): { additions: number; deletions: number } | null {
  if (!changes) return null
  let [additions, deletions] = [0, 0]
  for (const change of changes) {
    additions += linesOf(change.modifiedStartLineNumber, change.modifiedEndLineNumber)
    deletions += linesOf(change.originalStartLineNumber, change.originalEndLineNumber)
  }
  return { additions, deletions }
}
