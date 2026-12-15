import { EXTENSION_LANGUAGES } from './extensionLanguages'

// The language a file name's extension names, if it names one.
export function languageForName(name: string): string | undefined {
  return EXTENSION_LANGUAGES.get(name.slice(name.lastIndexOf('.') + 1).toLowerCase())
}
