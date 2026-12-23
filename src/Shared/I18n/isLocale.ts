import type { LocaleId } from './allMessages.ts'
import { LOCALES } from './locales.ts'

// By the list, not the messages: a window holds only the locale it speaks.
export function isLocale(id: unknown): id is LocaleId {
  return LOCALES.some((locale) => locale.id === id)
}
