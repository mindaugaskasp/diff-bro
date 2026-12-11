import type { LocaleId } from './allMessages.ts'
import { DEFAULT_LOCALE } from './defaultLocale.ts'
import { isLocale } from './isLocale.ts'

// A locale this build ships, whatever it was handed.
export function normalizeLocale(id: unknown): LocaleId {
  return isLocale(id) ? id : DEFAULT_LOCALE
}
