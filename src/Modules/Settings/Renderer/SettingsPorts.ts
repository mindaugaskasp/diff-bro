import type { Outside } from '../Domain/SettingsState/settingsStateFrom'

export interface SettingsPorts {
  // The settings file and, under a key of its own since long before it,
  // the theme.
  readonly storage: {
    settingsText: () => unknown
    themeName: () => unknown
    storeSettings: (text: string) => void
    storeTheme: (theme: string) => void
  }
  // What this machine says, for a file to be read against.
  readonly outside: (theme: unknown) => Outside
  // Main builds its menu once: it is told of a language picked.
  readonly tellMainLocale: (locale: string) => void
  // The tools last used with one more noted, the latest first.
  readonly noteRecentTool: (recent: readonly string[], id: string) => string[]
}
