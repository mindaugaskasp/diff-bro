import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { createSettingsStore } from '../../../../src/Modules/Settings/Renderer/createSettingsStore'
import type { SettingsPorts } from '../../../../src/Modules/Settings/Renderer/SettingsPorts'

type Disk = Map<'settings' | 'theme', string>

const portsOver = (disk: Disk): SettingsPorts => ({
  storage: {
    settingsText: () => disk.get('settings') ?? null,
    themeName: () => disk.get('theme') ?? null,
    storeSettings: (text): void => {
      disk.set('settings', text)
    },
    storeTheme: (theme): void => {
      disk.set('theme', theme)
    }
  },
  outside: (theme) => ({
    theme,
    isOsDark: false,
    defaultShortcut: 'Alt+Space',
    maxRecentTools: 5,
    isLocale: (id): id is string => id === 'en'
  }),
  tellMainLocale: (): void => undefined,
  noteRecentTool: (recent, id) => [id, ...recent]
})

// A window opened now, over what the disk holds.
const openSettings = (disk: Disk): ReturnType<ReturnType<typeof createSettingsStore>> => {
  setActivePinia(createPinia())
  return createSettingsStore(portsOver(disk))()
}

describe('a restored backup’s theme', () => {
  it('is the one the next launch opens with', () => {
    const disk: Disk = new Map([['theme', 'light']])
    openSettings(disk).restoreState({ theme: 'nord', maximizeDialogs: true })
    const relaunched = openSettings(disk)
    expect([relaunched.userTheme, relaunched.maximizeDialogs]).toEqual(['nord', true])
  })
})
