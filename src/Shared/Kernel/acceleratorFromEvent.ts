const NAMED: Readonly<Record<string, string>> = {
  ['Space']: 'Space',
  ['Enter']: 'Return',
  ['Tab']: 'Tab',
  ['Backspace']: 'Backspace',
  ['Delete']: 'Delete',
  ['Escape']: 'Escape',
  ['ArrowUp']: 'Up',
  ['ArrowDown']: 'Down',
  ['ArrowLeft']: 'Left',
  ['ArrowRight']: 'Right',
  ['Home']: 'Home',
  ['End']: 'End',
  ['PageUp']: 'PageUp',
  ['PageDown']: 'PageDown',
  ['Minus']: '-',
  ['Equal']: '=',
  ['BracketLeft']: '[',
  ['BracketRight']: ']',
  ['Semicolon']: ';',
  ['Quote']: "'",
  ['Backquote']: '`',
  ['Backslash']: '\\',
  ['Comma']: ',',
  ['Period']: '.',
  ['Slash']: '/'
}

const LETTER = /^Key([A-Z])$/
const DIGIT = /^Digit(\d)$/
const FUNCTION_KEY = /^F(?:[1-9]|1\d|2[0-4])$/

const plainKey = (code: string): string | undefined =>
  LETTER.exec(code)?.[1] ?? DIGIT.exec(code)?.[1]

const namedKey = (code: string): string | null =>
  FUNCTION_KEY.test(code) ? code : (NAMED[code] ?? null)

// The key by where it is on the keyboard, whatever the layout prints on
// it; null for one that cannot be bound.
const keyToken = (code: string): string | null => plainKey(code) ?? namedKey(code)

interface KeyDown {
  readonly code: string
  readonly ['ctrlKey']?: boolean
  readonly ['metaKey']?: boolean
  readonly ['altKey']?: boolean
  readonly ['shiftKey']?: boolean
}

// The binding a key press stands for; null for modifiers alone.
export function acceleratorFromEvent(pressed: KeyDown): string | null {
  const key = keyToken(pressed.code)
  if (key === null) return null
  const held = [
    pressed.ctrlKey === true || pressed.metaKey === true ? 'CommandOrControl' : null,
    pressed.altKey === true ? 'Alt' : null,
    pressed.shiftKey === true ? 'Shift' : null
  ]
  return [...held.filter((part) => part !== null), key].join('+')
}
