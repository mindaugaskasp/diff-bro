export interface Run {
  readonly isSame: boolean
  readonly leftStart: number
  readonly leftCount: number
  readonly rightStart: number
  readonly rightCount: number
}

const RUN_WIDTH = 5

// One run of a packed alignment.
export function runAt(runs: Int32Array, index: number): Run {
  const [same = 0, leftStart = 0, leftCount = 0, rightStart = 0, rightCount = 0] = runs.subarray(
    index * RUN_WIDTH,
    (index + 1) * RUN_WIDTH
  )
  return { isSame: same !== 0, leftStart, leftCount, rightStart, rightCount }
}
