const HOUR_MS = 3_600_000
const MINUTE_MS = 60_000
const SOON_MS = 15 * MINUTE_MS

interface Remaining {
  readonly hours: number
  readonly minutes: number
  readonly seconds: number
}

export interface DiffLifetime {
  readonly state: 'kept' | 'expired' | 'soon' | 'left'
  // Empty for a kept diff, which shows no chip.
  readonly textKey: string
  readonly remaining: Remaining
}

const NONE: Remaining = { hours: 0, minutes: 0, seconds: 0 }

function textKeyOf(remaining: Remaining): string {
  if (remaining.hours > 0) return 'savedDiffRow.lifetime.hours'
  return remaining.minutes > 0 ? 'savedDiffRow.lifetime.minutes' : 'savedDiffRow.lifetime.seconds'
}

// How long a saved diff has left: kept, a countdown warming to "soon" in the
// last stretch, then expired.
export function diffLifetime(expiresAt: number | null, now: number): DiffLifetime {
  if (expiresAt === null) return { state: 'kept', textKey: '', remaining: NONE }
  const left = expiresAt - now
  if (left <= 0)
    return { state: 'expired', textKey: 'savedDiffRow.lifetime.expired', remaining: NONE }
  const remaining = {
    hours: Math.floor(left / HOUR_MS),
    minutes: Math.floor((left % HOUR_MS) / MINUTE_MS),
    seconds: Math.floor((left % MINUTE_MS) / 1000)
  }
  return { state: left <= SOON_MS ? 'soon' : 'left', textKey: textKeyOf(remaining), remaining }
}
