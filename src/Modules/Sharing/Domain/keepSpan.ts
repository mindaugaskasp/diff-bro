import { DEFAULT_TTL_HOURS } from './defaultTtlHours'
import { MAX_KEEP_HOURS } from './maxKeepHours'

const HOUR_MS = 3_600_000
const SHORTEST_HOURS = 0.1

// How long a diff is kept, in milliseconds. Clamped on the way in, so no
// caller can ask for more than the ceiling.
export function keepSpan(hours: number | null | undefined): number {
  const asked = hours === null || hours === undefined || !hours ? DEFAULT_TTL_HOURS : hours
  return Math.min(Math.max(asked, SHORTEST_HOURS), MAX_KEEP_HOURS) * HOUR_MS
}
