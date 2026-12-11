import { DEFAULT_LOCALE } from './defaultLocale.ts'
import { isLocale } from './isLocale.ts'

// A locale this build ships, whatever it was handed.
export function normalizeLocale(id: unknown): string {
  return isLocale(id) ? id : DEFAULT_LOCALE
}
