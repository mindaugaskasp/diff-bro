const SECOND_MS = 1000
const MINUTE_MS = 60_000
const HOUR_MS = 3_600_000

// Until a countdown chip next reads differently, or a diff expires. Under an
// hour a chip shows seconds; above it, minutes. A kept diff never wakes it.
export function countdownDelay(expiries: readonly (number | null)[], now: number): number | null {
  const lefts = expiries.flatMap((ends) => (ends !== null && ends > now ? [ends - now] : []))
  if (lefts.length === 0) return null
  return Math.min(...lefts.map((left) => (left % (left <= HOUR_MS ? SECOND_MS : MINUTE_MS)) + 1))
}
