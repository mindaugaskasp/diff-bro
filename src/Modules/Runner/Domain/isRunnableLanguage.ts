import type { Language } from './Language'
import { RUNNABLE_LANGUAGES } from './runnableLanguages'

export function isRunnableLanguage(language: unknown): language is Language {
  return RUNNABLE_LANGUAGES.some((runnable) => runnable === language)
}
