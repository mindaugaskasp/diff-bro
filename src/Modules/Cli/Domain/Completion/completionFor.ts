import { matchingNames } from './matchingNames'

function sharedLength(one: string, other: string): number {
  const limit = Math.min(one.length, other.length)
  let length = 0
  while (
    length < limit &&
    one.charAt(length).toLowerCase() === other.charAt(length).toLowerCase()
  ) {
    length += 1
  }
  return length
}

// The text to show after the caret: as far as every match agrees and no
// further, in the casing of a stored name. Completing past where the library
// stops agreeing would guess.
export function completionFor(typed: unknown, names: unknown): string {
  const text = typeof typed === 'string' ? typed : ''
  const matches = matchingNames(text, names)
  // A match whose casing agrees with what was typed leads, or the ghost would
  // depend on store order.
  const ordered = matches.toSorted(
    (one, other) => Number(other.startsWith(text)) - Number(one.startsWith(text))
  )
  let agreed = ordered[0] ?? ''
  for (const match of ordered) agreed = agreed.slice(0, sharedLength(agreed, match))
  return agreed.slice(text.length)
}
