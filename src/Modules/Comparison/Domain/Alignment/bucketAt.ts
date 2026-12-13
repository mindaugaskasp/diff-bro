import type { DigestSide } from '../LineIndex/DigestSide'

const LANE = 4_294_967_296

// A number is exact to 53 bits, so this names a bucket and not a digest.
// Every candidate it gives is confirmed by the full width of both lanes: a
// bucket collision costs an anchor, never a wrong match.
export function bucketAt(side: DigestSide, line: number): number {
  return Number(side.high[line]) * LANE + Number(side.low[line])
}
