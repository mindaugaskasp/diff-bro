import { mediumDateTime } from '../Epoch/mediumDateTime'
import { relativeTime } from '../Epoch/relativeTime'

interface TimeClaim {
  readonly key: string
  readonly epoch: number
  readonly when: string
  readonly relative: string
}

export interface JwtClaims {
  readonly alg: string
  readonly rows: TimeClaim[]
  readonly isExpired: boolean
  readonly isNotYetValid: boolean
}

const TIME_CLAIMS = ['iat', 'nbf', 'exp']
const PER_SECOND = 1000
const NO_ALGORITHM = '—'

function fieldOf(holder: unknown, key: string): unknown {
  return typeof holder === 'object' && holder !== null ? Reflect.get(holder, key) : undefined
}

function secondsAt(payload: unknown, key: string): number | null {
  const claim = fieldOf(payload, key)
  return typeof claim === 'number' ? claim : null
}

function claimRows(payload: unknown, now: number): TimeClaim[] {
  return TIME_CLAIMS.flatMap((key) => {
    const epoch = secondsAt(payload, key)
    if (epoch === null) return []
    const milliseconds = epoch * PER_SECOND
    return [
      { key, epoch, when: mediumDateTime(milliseconds), relative: relativeTime(milliseconds - now) }
    ]
  })
}

function algorithmOf(header: unknown): string {
  const algorithm = fieldOf(header, 'alg') ?? NO_ALGORITHM
  return typeof algorithm === 'string' ? algorithm : JSON.stringify(algorithm)
}

// The time claims made readable, and whether the token is inside its window.
// Nothing here verifies a signature.
export function jwtClaims(header: unknown, payload: unknown, now = Date.now()): JwtClaims {
  const expiry = secondsAt(payload, 'exp')
  const notBefore = secondsAt(payload, 'nbf')
  return {
    alg: algorithmOf(header),
    rows: claimRows(payload, now),
    isExpired: expiry !== null && expiry * PER_SECOND <= now,
    isNotYetValid: notBefore !== null && notBefore * PER_SECOND > now
  }
}
