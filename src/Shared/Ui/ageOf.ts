const STEPS: readonly (readonly [string, number, number])[] = [
  ['m', 60, 60],
  ['h', 60 * 60, 24],
  ['d', 24 * 60 * 60, 7],
  ['w', 7 * 24 * 60 * 60, 5]
]
const DAY = 24 * 60 * 60

// A compact age, "now", "5m" or "3d", recomputed on render. Not a date
// library: this is elapsed seconds divided, with no calendar, time zone or
// daylight saving in it.
export function ageOf(stamp: number): string {
  const seconds = Math.max(1, Math.floor((Date.now() - stamp) / 1000))
  if (seconds < 60) return 'now'
  const step = STEPS.find(([, size, below]) => Math.floor(seconds / size) < below)
  if (step) return `${String(Math.floor(seconds / step[1]))}${step[0]}`
  const days = Math.floor(seconds / DAY)
  const months = Math.floor(days / 30)
  return months < 12 ? `${String(months)}mo` : `${String(Math.floor(days / 365))}y`
}
