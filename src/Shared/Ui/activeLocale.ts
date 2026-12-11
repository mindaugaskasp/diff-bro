import { i18n } from './i18n'

// The locale now rendering, chosen or inherited.
export function activeLocale(): string {
  return i18n.global.locale.value
}
