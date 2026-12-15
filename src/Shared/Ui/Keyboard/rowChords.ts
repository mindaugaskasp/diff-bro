import { caretOf } from './caretOf'

const isMod = (pressed: KeyboardEvent): boolean => pressed.ctrlKey || pressed.metaKey

// Cmd or Ctrl with a letter. Alt is left out: AltGr reports as Ctrl and
// Alt together on European layouts.
export const isChord = (pressed: KeyboardEvent, letter: string): boolean =>
  isMod(pressed) && !pressed.altKey && pressed.key.toLowerCase() === letter

const isCopyChord = (pressed: KeyboardEvent): boolean =>
  isMod(pressed) && pressed.key.toLowerCase() === 'c'

const hasSelection = (pressed: KeyboardEvent): boolean => {
  const caret = caretOf(pressed.target)
  return caret !== null && caret.start !== caret.end
}

// A copy taken by the rows: a selection in the field copies as it would.
export const isRowCopy = (pressed: KeyboardEvent): boolean =>
  isCopyChord(pressed) && !hasSelection(pressed)

export const isFieldCopy = (pressed: KeyboardEvent): boolean =>
  isCopyChord(pressed) && hasSelection(pressed)

// The right arrow drills in only from the end of the query, so it never
// fights the caret.
export function isCaretAtEnd(pressed: KeyboardEvent): boolean {
  const caret = caretOf(pressed.target)
  return caret === null || (caret.start === caret.end && caret.end === caret.length)
}
