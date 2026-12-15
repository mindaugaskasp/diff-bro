import type { Run } from './AlignmentPart'

const endOf = (run: Run): number =>
  run.leftStart + (run.kind === 'same' ? run.count : run.leftCount)

const mergedSame = (last: Run, next: Run): Run | null =>
  last.kind === 'same' && next.kind === 'same' ? { ...last, count: last.count + next.count } : null

function mergedDiff(last: Run, next: Run): Run | null {
  if (last.kind !== 'diff' || next.kind !== 'diff') return null
  const [leftCount, rightCount] = [
    last.leftCount + next.leftCount,
    last.rightCount + next.rightCount
  ]
  return { ...last, leftCount, rightCount }
}

// Adds a run to the runs so far. Two runs of one kind that touch are one
// run: the trimmed head and the first anchor often say two halves of one
// stretch.
export function absorbRun(runs: Run[], next: Run): void {
  const last = runs.at(-1)
  const isTouching = last !== undefined && endOf(last) === next.leftStart
  const merged = isTouching ? (mergedSame(last, next) ?? mergedDiff(last, next)) : null
  if (merged) runs.splice(-1, 1, merged)
  else runs.push(next)
}
