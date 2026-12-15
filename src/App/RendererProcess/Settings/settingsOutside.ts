import { osTheme } from '../../../Modules/Settings/renderer'
import { MAX_RECENT_TOOLS } from '../../../Modules/TextTools/renderer'
import { platformId } from '../../../Shared/Ui/Keyboard/platformId'
import { isLocale } from '../../../Shared/I18n/isLocale'
import { defaultQuickLookShortcut } from '../../../Shared/Kernel/defaultQuickLookShortcut'

// What a settings file is read against: the theme kept beside it, and
// what this machine says.
export function settingsOutside(theme: unknown): {
  theme: unknown
  isOsDark: boolean
  defaultShortcut: string
  maxRecentTools: number
  isLocale: (id: unknown) => id is string
} {
  return {
    theme,
    isOsDark: osTheme.isDark(),
    defaultShortcut: defaultQuickLookShortcut(platformId),
    maxRecentTools: MAX_RECENT_TOOLS,
    isLocale
  }
}
