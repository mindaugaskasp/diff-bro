import { activeLocale } from '../../../Shared/Ui/Locale/activeLocale'
import { FILE_TYPE_LIMITS } from '../Domain/Limit/fileTypeLimits'
import type { SettingsState } from '../Domain/SettingsState/SettingsState'
import type { SettingsGetters } from './SettingsStore'

const KILOBYTE = 1024
const FALLBACK_MB = 10

const limitMb = (state: SettingsState, type: string): number =>
  state.fileSizeLimitsMb[type] ?? FILE_TYPE_LIMITS[type]?.default ?? FALLBACK_MB

export const settingsReaders: SettingsGetters = {
  maxSnippetSizeBytes: (state) => state.maxSnippetSizeKb * KILOBYTE,
  dialogSize: (state) => (name) => state.dialogSizes[name] ?? null,
  fileSizeLimitMb: (state) => (type) => limitMb(state, type),
  fileSizeLimitBytes: (state) => (type) => limitMb(state, type) * KILOBYTE * KILOBYTE,
  activeLocale: (state) => state.locale ?? activeLocale(),
  pickedTheme: (state) => (state.rotateThemeDaily ? state.theme : state.userTheme)
}
