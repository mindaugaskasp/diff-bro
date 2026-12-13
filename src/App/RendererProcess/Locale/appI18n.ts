import { preferredLocale } from '../../../Shared/I18n/preferredLocale'
import { i18n } from '../../../Shared/Ui/Locale/i18n'
import { storedSetting } from '../Persistence/storedSetting'

function startedI18n(): typeof i18n {
  i18n.global.locale.value = preferredLocale(storedSetting('locale'), navigator.language)
  return i18n
}

// The catalogue, started in the locale the person chose; both windows install it.
export const appI18n = startedI18n()
