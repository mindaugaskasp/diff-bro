import { defineStore } from 'pinia'
import { settingsStateFrom } from '../Domain/SettingsState/settingsStateFrom'
import { keepActions } from './keepActions'
import { limitActions } from './limitActions'
import { looseSwitches } from './looseSwitches'
import { settingsFile } from './settingsFile'
import type { SettingsPorts } from './SettingsPorts'
import { settingsReaders } from './settingsReaders'
import type { SettingsStoreDefinition } from './SettingsStore'
import { shellActions } from './shellActions'
import { sidebarActions } from './sidebarActions'
import { strictSwitches } from './strictSwitches'
import { themeActions } from './themeActions'

// The preferences of the app. They are plain text on disk and hold no
// secret; each is put back in range as it is read and as it is set.
export function createSettingsStore(ports: SettingsPorts): SettingsStoreDefinition {
  return defineStore('settings', {
    state: () =>
      settingsStateFrom(
        settingsFile(ports.storage.settingsText()),
        ports.outside(ports.storage.themeName())
      ),
    getters: settingsReaders,
    actions: {
      ...themeActions(ports),
      ...looseSwitches(),
      ...strictSwitches(),
      ...sidebarActions(),
      ...limitActions(),
      ...shellActions(ports),
      ...keepActions(ports)
    }
  })
}
