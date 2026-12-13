import { MAX_TTL_MS } from './maxTtlMs'

// The longest a diff is kept or sealed for: one ceiling for both.
export const MAX_KEEP_HOURS = MAX_TTL_MS / 3_600_000
