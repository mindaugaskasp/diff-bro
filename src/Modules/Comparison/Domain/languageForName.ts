import { EXTENSION_LANGUAGES } from './extensionLanguages'

// The language a file name's extension names, if it names one.
export function languageForName(name: string): string | undefined {
  return EXTENSION_LANGUAGES.get(name.split('.').at(-1)?.toLowerCase() ?? '')
}
