import type { Clock } from './Clock'
import { resolvedToken } from './resolvedToken'

// Tolerant of spacing, because a name is typed by hand.
const PLACEHOLDER = /\{\{\s*([a-zA-Z]+)\s*\}\}/gu

// The text with every known token replaced, once, at save: a name that
// re-evaluated on every read would rename yesterday's note to today. An
// unknown token is left exactly as typed, since blanking it would lose what
// the person meant to keep.
export function expandTemplates(text: string | null | undefined, clock: Clock = {}): string {
  if (!text?.includes('{{')) return text ?? ''
  return text.replaceAll(PLACEHOLDER, (whole, name: string) => resolvedToken(name, clock) ?? whole)
}
