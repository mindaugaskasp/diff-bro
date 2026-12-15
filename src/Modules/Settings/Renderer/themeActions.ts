import { isDarkTheme } from '../Domain/Theme/isDarkTheme'
import { normalizeTheme } from '../Domain/Theme/normalizeTheme'
import { resolveTheme } from '../Domain/Theme/resolveTheme'
import { themeForDay } from '../Domain/Theme/themeForDay'
import { applyTheme } from './applyTheme'
import { crossFadeTheme } from './crossFadeTheme'
import { osTheme } from './osTheme'
import type { SettingsPorts } from './SettingsPorts'
import type { SettingsSelf, ThemeActions } from './SettingsStore'

export function themeActions(ports: SettingsPorts): ThemeActions & ThisType<SettingsSelf> {
  return {
    initTheme(): void {
      this.resolveActiveTheme()
      osTheme.onChange(() => {
        this.resolveActiveTheme()
      })
    },
    resolveActiveTheme(): void {
      const theme = this.rotateThemeDaily
        ? themeForDay()
        : resolveTheme(this.userTheme, osTheme.isDark())
      crossFadeTheme(theme, () => {
        this.theme = theme
        applyTheme(theme)
      })
    },
    // While they rotate, the pick is kept for after and the day's stays.
    setTheme(id): void {
      this.userTheme = normalizeTheme(id)
      ports.storage.storeTheme(this.userTheme)
      this.resolveActiveTheme()
    },
    toggleTheme(): void {
      const isDark = isDarkTheme(resolveTheme(this.userTheme, osTheme.isDark()))
      this.setTheme(isDark ? 'light' : 'dark')
    }
  }
}
