// A session is packed, sealed and written whole each time, so a heavy one
// waits a pause longer for each of these it holds.
const CHARS_PER_PAUSE = 500_000
const LONGEST_PAUSES = 8

export function sessionPause(weight: number, pause: number): number {
  return pause * Math.min(LONGEST_PAUSES, 1 + Math.floor(weight / CHARS_PER_PAUSE))
}
