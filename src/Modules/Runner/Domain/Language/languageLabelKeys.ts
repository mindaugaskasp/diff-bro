import type { Language } from './Language'

// Catalogue keys for each language's name, resolved at each use.
export const LANGUAGE_LABEL_KEYS: Readonly<Record<Language, string>> = {
  php: 'language.php',
  python: 'language.python',
  curl: 'language.curl'
}
