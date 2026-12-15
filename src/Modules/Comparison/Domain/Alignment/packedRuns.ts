import type { Run } from './AlignmentPart'

const NUMBERS_A_RUN = 5

// The runs as one flat block of quintuples: whether it is the same, then
// where it starts and how many lines it takes on the left and on the right.
// Compact on purpose: it crosses to a window as one block and not as
// millions of objects.
export function packedRuns(runs: readonly Run[]): Int32Array<ArrayBuffer> {
  const packed = new Int32Array(runs.length * NUMBERS_A_RUN)
  for (const [place, run] of runs.entries()) {
    const isSame = run.kind === 'same'
    const [leftCount, rightCount] = isSame
      ? [run.count, run.count]
      : [run.leftCount, run.rightCount]
    packed.set(
      [isSame ? 1 : 0, run.leftStart, leftCount, run.rightStart, rightCount],
      place * NUMBERS_A_RUN
    )
  }
  return packed
}
