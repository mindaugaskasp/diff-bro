import {
  normalizeTheme,
  osTheme,
  resolveTheme,
  themeForDay
} from '../../../Modules/Settings/renderer'
import { fieldOf } from '../WindowApi/fieldOf'
import { storedJson } from '../Persistence/storedJson'
import { storedText } from '../Persistence/storedText'

// The main window's theme, read from what it stored, the daily rotation included.
export function launcherTheme(): string {
  if (fieldOf(storedJson('settings'), 'rotateThemeDaily') === true) return themeForDay()
  return resolveTheme(normalizeTheme(storedText('theme')), osTheme.isDark())
}
