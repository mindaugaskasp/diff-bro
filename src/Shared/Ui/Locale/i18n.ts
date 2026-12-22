import { createI18n } from 'vue-i18n'
import { DEFAULT_LOCALE } from '../../I18n/defaultLocale'
import en from '../../I18n/en.json'
import { preferredLocale } from '../../I18n/preferredLocale'

// The renderer's half of the catalogue, over the same messages main reads. One
// instance for both renderer entries; it starts in the system's locale until
// the entry tells it what was chosen. English alone is here from the start:
// loadLocale brings in another when it is chosen.
export type Catalogue = typeof en

const SHIPPED: Record<string, Catalogue> = { en }

export const i18n = createI18n({
  legacy: false,
  globalInjection: true,
  locale: preferredLocale(undefined, navigator.language),
  fallbackLocale: DEFAULT_LOCALE,
  messages: SHIPPED,
  // A missing key renders its own id, which the pseudolocale run and the i18n
  // check both catch.
  missingWarn: false,
  fallbackWarn: false
})
