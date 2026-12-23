import { normalizeLocale } from '../../I18n/normalizeLocale'
import { i18n } from './i18n'
import { loadLocale } from './loadLocale'

export function setLocale(locale: unknown): void {
  const id = normalizeLocale(locale)
  i18n.global.locale.value = id
  document.documentElement.lang = id
  void loadLocale(id)
}
