import { CODE_ALPHABET } from './codeAlphabet'
import { CODE_LENGTH } from './codeLength'

// A pairing code as it was typed, in any case and spacing, or null when it is not one.
export function normalizeCode(text: unknown): string | null {
  if (typeof text !== 'string') return null
  const code = text.toUpperCase().replaceAll(/[\s-]/g, '')
  if (code.length !== CODE_LENGTH) return null
  return Array.from(code).every((char) => CODE_ALPHABET.includes(char)) ? code : null
}
