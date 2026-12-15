import type { DigestSide } from '../LineIndex/DigestSide'

// Whether a line of the left and a line of the right have the same digest,
// by the full width of both lanes.
export type LineMatcher = (leftLine: number, rightLine: number) => boolean

export function lineMatcher(left: DigestSide, right: DigestSide): LineMatcher {
  return (leftLine, rightLine) =>
    left.high[leftLine] === right.high[rightLine] && left.low[leftLine] === right.low[rightLine]
}
