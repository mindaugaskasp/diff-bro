import { CODE_ALPHABET } from './codeAlphabet'
import { CODE_LENGTH } from './codeLength'

export interface CodeBoxes {
  readonly characters: readonly string[]
  readonly nextIndex: number | null
}

// What each box of a pairing code shows as it is typed: a character outside the alphabet fills none.
export function codeBoxes(typed: string): CodeBoxes {
  const kept = Array.from(typed.toUpperCase())
    .filter((char) => CODE_ALPHABET.includes(char))
    .slice(0, CODE_LENGTH)
  return {
    characters: [...kept, ...Array<string>(CODE_LENGTH - kept.length).fill('')],
    nextIndex: kept.length < CODE_LENGTH ? kept.length : null
  }
}
