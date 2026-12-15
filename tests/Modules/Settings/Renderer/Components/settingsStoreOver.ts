import { createPinia, setActivePinia } from 'pinia'
import { createSettingsStore } from '../../../../../src/Modules/Settings/Renderer/createSettingsStore'
import type { SettingsStore } from '../../../../../src/Modules/Settings/Renderer/SettingsStore'

export interface SettingsDisk {
  readonly store: SettingsStore
  // The settings file as last written, as fields.
  readonly written: () => Readonly<Record<string, unknown>>
  readonly toldLocales: readonly string[]
}

const isLocale = (id: unknown): id is string => id === 'en' || id === 'en-XA'

// A settings store over a file holding what is given, on a light system.
export function settingsStoreOver(stored: Readonly<Record<string, unknown>> = {}): SettingsDisk {
  const disk = { text: JSON.stringify(stored) }
  const toldLocales: string[] = []
  setActivePinia(createPinia())
  const store = createSettingsStore({
    storage: {
      settingsText: () => disk.text,
      themeName: () => null,
      storeSettings: (text): void => {
        disk.text = text
      },
      storeTheme: (): void => undefined
    },
    outside: (theme) => ({
      theme,
      isOsDark: false,
      defaultShortcut: 'CommandOrControl+Shift+Space',
      maxRecentTools: 4,
      isLocale
    }),
    tellMainLocale: (locale): void => {
      toldLocales.push(locale)
    },
    noteRecentTool: (recent, id) => [id, ...recent]
  })()
  const written = (): Readonly<Record<string, unknown>> => {
    const parsed: unknown = JSON.parse(disk.text)
    return typeof parsed === 'object' && parsed !== null ? { ...parsed } : {}
  }
  return { store, written, toldLocales }
}
