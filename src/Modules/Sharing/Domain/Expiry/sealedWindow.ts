import { MAX_TTL_MS } from './maxTtlMs'

interface Kept {
  readonly createdAt: number
  readonly expiresAt: number | null
}

// The sender's own window, so both copies end together. A diff kept for good
// has none to send and sealing needs one, so it goes with a full week from now.
export function sealedWindow(kept: Kept, now: number): { createdAt: number; expiresAt: number } {
  if (kept.expiresAt === null) return { createdAt: now, expiresAt: now + MAX_TTL_MS }
  return { createdAt: kept.createdAt, expiresAt: kept.expiresAt }
}
