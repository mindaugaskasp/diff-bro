import { normalizeLocale } from '../../I18n/normalizeLocale'
import { i18n } from './i18n'

export function setLocale(locale: unknown): void {
  i18n.global.locale.value = normalizeLocale(locale)
  document.documentElement.lang = i18n.global.locale.value
}
