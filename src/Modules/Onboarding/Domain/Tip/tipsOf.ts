import type { TipState } from './TipState'
type Fields = Readonly<Record<string, unknown>>

const textOf = (held: unknown): string | null => (typeof held === 'string' ? held : null)
const textsOf = (held: unknown): string[] =>
  Array.isArray(held) ? held.filter((text): text is string => typeof text === 'string') : []

// The tips as the file holds them, read back into range; a fresh install
// begins on the day given.
export function tipsOf(stored: unknown, since: string | null = null): TipState {
  const held: Fields = typeof stored === 'object' && stored !== null ? { ...stored } : {}
  return {
    on: held['on'] !== false,
    known: textsOf(held['known']),
    seen: textsOf(held['seen']),
    shownOn: textOf(held['shownOn']),
    since: textOf(held['since']) ?? since
  }
}
