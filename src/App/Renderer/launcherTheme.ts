import { normalizeTheme, osTheme, resolveTheme, themeForDay } from '../../Modules/Settings/renderer'
import { fieldOf } from './fieldOf'
import { storedJson } from './storedJson'
import { storedText } from './storedText'

// The main window's theme, read from what it stored, the daily rotation included.
export function launcherTheme(): string {
  if (fieldOf(storedJson('settings'), 'rotateThemeDaily') === true) return themeForDay()
  return resolveTheme(normalizeTheme(storedText('theme')), osTheme.isDark())
}
