import type { Run } from './AlignmentPart'

const endOf = (run: Run): number =>
  run.leftStart + (run.kind === 'same' ? run.count : run.leftCount)

function grow(last: Run, next: Run): void {
  if (last.kind === 'same' && next.kind === 'same') {
    Object.assign(last, { count: last.count + next.count })
  } else if (last.kind === 'diff' && next.kind === 'diff') {
    const [leftCount, rightCount] = [
      last.leftCount + next.leftCount,
      last.rightCount + next.rightCount
    ]
    Object.assign(last, { leftCount, rightCount })
  }
}

// Adds a run to the runs so far. Two runs of one kind that touch are one
// run: the trimmed head and the first anchor often say two halves of one
// stretch.
export function absorbRun(runs: Run[], next: Run): void {
  const last = runs.at(-1)
  const isTouching = last?.kind === next.kind && endOf(last) === next.leftStart
  if (last && isTouching) grow(last, next)
  else runs.push(next)
}
