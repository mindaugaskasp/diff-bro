import { appI18n } from './appI18n'
import { loadLocale } from '../../../Shared/Ui/Locale/loadLocale'

// English is in the bundle and starts at once; any other locale is loaded
// first, so the first paint is already in it.
export function startInLocale(start: () => void): void {
  const { availableLocales, locale } = appI18n.global
  if (availableLocales.includes(locale.value)) {
    start()
    return
  }
  void loadLocale(locale.value).finally(start)
}
