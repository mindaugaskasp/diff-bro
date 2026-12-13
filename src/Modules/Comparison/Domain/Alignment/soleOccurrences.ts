import type { DigestSide } from '../LineIndex/DigestSide'

import { bucketAt } from './bucketAt'

// Each bucket's only line in [from, until), or -1 once the bucket repeats.
export function soleOccurrences(
  ...[side, from, until]: [DigestSide, number, number]
): Map<number, number> {
  const seen = new Map<number, number>()
  for (let line = from; line < until; line += 1) {
    const bucket = bucketAt(side, line)
    seen.set(bucket, seen.has(bucket) ? -1 : line)
  }
  return seen
}
