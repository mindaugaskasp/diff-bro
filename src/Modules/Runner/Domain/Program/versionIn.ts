import { isRunnableLanguage } from '../Language/isRunnableLanguage'

const VERSIONS = {
  php: /^PHP (\d+\.\d+\.\d+)/m,
  python: /^Python (\d+\.\d+\.\d+)/m,
  curl: /^curl (\d+\.\d+\.\d+)/m
} as const

// The version a program printed, if it answered as that language. Null turns
// away a program that is something else, or printed nothing.
export function versionIn(language: unknown, output: string | null): string | null {
  if (output === null || !isRunnableLanguage(language)) return null
  return VERSIONS[language].exec(output)?.[1] ?? null
}
