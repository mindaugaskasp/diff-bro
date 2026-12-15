import { clampWindowHours } from './clampWindowHours'

const HOUR_MS = 3_600_000

// A save is what offers a backup; the window is what stops every save from taking one.
export function isDue(lastMoment: number | null, windowHours: unknown, now: number): boolean {
  if (lastMoment === null) return true
  return now - lastMoment >= clampWindowHours(windowHours) * HOUR_MS
}
