import { settingsStateFrom } from '../Domain/SettingsState/settingsStateFrom'
import { settingsFile } from './settingsFile'
import type { SettingsPorts } from './SettingsPorts'
import type { KeepActions, SettingsSelf } from './SettingsStore'
import { storedSettings } from './storedSettings'

// What is written is what a backup carries, so a setting added to the
// one travels in the other without being remembered there. The theme is
// kept apart from the file, so a restore writes both.
export function keepActions(ports: SettingsPorts): KeepActions & ThisType<SettingsSelf> {
  return {
    persist(): void {
      ports.storage.storeSettings(JSON.stringify(storedSettings(this)))
    },
    backupState(): Record<string, unknown> {
      return { ...settingsFile(ports.storage.settingsText()), theme: this.userTheme }
    },
    restoreState(state): void {
      if (typeof state !== 'object' || state === null) return
      const fields = settingsFile(JSON.stringify(state))
      Object.assign(this, settingsStateFrom(fields, ports.outside(fields['theme'])))
      this.persist()
      ports.storage.storeTheme(this.userTheme)
      this.resolveActiveTheme()
    }
  }
}
