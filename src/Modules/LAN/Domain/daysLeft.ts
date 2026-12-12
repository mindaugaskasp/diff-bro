const DAY_MS = 86_400_000

// Whole days before something deletes itself: never fewer than one.
export function daysLeft(expiresAt: number, now: number): number {
  return Math.max(1, Math.ceil((expiresAt - now) / DAY_MS))
}
