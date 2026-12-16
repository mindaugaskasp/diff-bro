import { FORMAT_TYPES } from './formatTypes'

const FORMATTABLE: readonly string[] = [...FORMAT_TYPES.map((type) => type.id), 'plaintext', '']

// Format is offered only where it can work: a formatter's own language, or
// text whose language says nothing yet.
export function isFormattableLanguage(language: string): boolean {
  return FORMATTABLE.includes(language)
}
