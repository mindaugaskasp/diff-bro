import { WINDOW_HOURS } from './windowHours'

// Only what is no number falls back. Zero is out of range, not missing, and
// clamping it is what "the offered range" means. The setting comes from a file
// the user can edit.
export function clampWindowHours(hours: unknown): number {
  const count = Number(hours)
  if (!Number.isFinite(count)) return WINDOW_HOURS.fallback
  return Math.min(Math.max(Math.round(count), WINDOW_HOURS.min), WINDOW_HOURS.max)
}
