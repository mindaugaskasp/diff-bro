// The renderer's vue-i18n instance lives in src/Shared/Ui; this is the app's
// half: starting it in the locale the user chose. Installed on both renderer
// entries, the app window and the quick look-up launcher.
//
// Where translation is allowed to be called from:
//   components / composables / stores / features → `$t` in a template, `t` here
//   utils/                                       → NEVER. utils/ is pure and
//     cannot import Vue, so it exports key IDs and the caller translates them.
//     That also keeps a locale change reactive: a string baked into a util at
//     module load would never update.
import { preferredLocale } from '../../../Shared/I18n/preferredLocale'
import { i18n } from '../../../Shared/Ui/i18n'
import { loadPersistedJson } from '../persist'

i18n.global.locale.value = preferredLocale(loadPersistedJson('settings').locale, navigator.language)

export { i18n }
export { activeLocale } from '../../../Shared/Ui/activeLocale'
export { setLocale } from '../../../Shared/Ui/setLocale'
export { t } from '../../../Shared/Ui/t'
