import type { Region } from './AlignmentPart'
import type { Sides } from './Sides'
import { bucketAt } from './bucketAt'
import { soleOccurrences } from './soleOccurrences'

// Lines that occur once on each side of the region, as a flat
// [left, right, left, right, …] with the left lines increasing. The right
// lines need not increase: the longest increasing run of them resolves that.
export function anchorPairs({ left, right, isSame }: Sides, region: Region): number[] {
  const onLeft = soleOccurrences(left, region.leftStart, region.leftEnd)
  const onRight = soleOccurrences(right, region.rightStart, region.rightEnd)
  const pairs: number[] = []
  for (let line = region.leftStart; line < region.leftEnd; line += 1) {
    const bucket = bucketAt(left, line)
    const match = onLeft.get(bucket) === line ? (onRight.get(bucket) ?? -1) : -1
    if (match >= 0 && isSame(line, match)) pairs.push(line, match)
  }
  return pairs
}
