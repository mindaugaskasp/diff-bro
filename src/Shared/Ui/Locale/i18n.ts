import { createI18n } from 'vue-i18n'
import { allMessages } from '../../I18n/allMessages'
import { DEFAULT_LOCALE } from '../../I18n/defaultLocale'
import { preferredLocale } from '../../I18n/preferredLocale'

// The renderer's half of the catalogue, over the same messages main reads. One
// instance for both renderer entries; it starts in the system's locale until
// the entry tells it what was chosen.
export const i18n = createI18n({
  legacy: false,
  globalInjection: true,
  locale: preferredLocale(undefined, navigator.language),
  fallbackLocale: DEFAULT_LOCALE,
  messages: allMessages(),
  // A missing key renders its own id, which the pseudolocale run and the i18n
  // check both catch.
  missingWarn: false,
  fallbackWarn: false
})
