import { MAIN_LOCALE } from './mainLocale'

// Main's translation, by its conventional name: it reads once in every
// menu row.
export function t(key: string, args?: Readonly<Record<string, unknown>> | number): string {
  return MAIN_LOCALE.translate(key, args)
}
