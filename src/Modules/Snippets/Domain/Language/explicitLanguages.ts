import { SNIPPET_LANGUAGES } from './snippetLanguages'

// 'auto' is the request to detect, not a syntax to offer.
export const EXPLICIT_LANGUAGES: readonly string[] = SNIPPET_LANGUAGES.map(
  (language) => language.id
).filter((id) => id !== 'auto')
