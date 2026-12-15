import { STOP_AFTER_MINUTES } from './stopAfterMinutes'

// Whole minutes as typed, or null for what main would refuse.
export function stopAfterFrom(typed: unknown): number | null {
  const digits = (
    typeof typed === 'string' || typeof typed === 'number' ? String(typed) : ''
  ).trim()
  if (!/^\d+$/.test(digits)) return null
  const minutes = Number(digits)
  return minutes <= STOP_AFTER_MINUTES.max ? minutes : null
}
