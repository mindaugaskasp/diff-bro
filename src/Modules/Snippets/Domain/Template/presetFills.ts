import type { Clock } from './Clock'
import { resolvedToken } from './resolvedToken'

// What a fill-in starts with: a date or clock token is already filled, and
// every other blank is empty.
export function presetFills(blanks: readonly string[], clock: Clock = {}): Record<string, string> {
  return Object.fromEntries(blanks.map((blank) => [blank, resolvedToken(blank, clock) ?? '']))
}
