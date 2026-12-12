import { MAX_TTL_MS } from './maxTtlMs.ts'

const CLOCK_SKEW_MS = 5 * 60 * 1000

type Refusal = 'expired' | 'invalid-ttl'

function timesOf(entry: unknown): [number, number] | null {
  if (typeof entry !== 'object' || entry === null) return null
  const createdAt: unknown = Reflect.get(entry, 'createdAt')
  const expiresAt: unknown = Reflect.get(entry, 'expiresAt')
  const hasTimes = Number.isFinite(createdAt) && Number.isFinite(expiresAt)
  return hasTimes ? [Number(createdAt), Number(expiresAt)] : null
}

// Why an entry's lifetime is refused, or null. Enforced when sealing and when
// opening, so a shared diff can never outlive the ceiling anywhere.
export function ttlRefusal(entry: unknown, now: number = Date.now()): Refusal | null {
  const times = timesOf(entry)
  if (!times) return 'invalid-ttl'
  const [createdAt, expiresAt] = times
  if (expiresAt <= now) return 'expired'
  if (expiresAt - createdAt > MAX_TTL_MS) return 'invalid-ttl'
  // From now as well: a making dated ahead would otherwise stretch the window.
  return expiresAt - now > MAX_TTL_MS + CLOCK_SKEW_MS ? 'invalid-ttl' : null
}
