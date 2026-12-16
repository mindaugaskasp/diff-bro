import type { SettingsSelf, StrictSwitches } from './SettingsStore'

export function strictSwitches(): StrictSwitches & ThisType<SettingsSelf> {
  return {
    setAutoCloseOldest(isOn): void {
      this.autoCloseOldest = isOn === true
      this.persist()
    },
    setAutoBackup(isOn): void {
      this.autoBackup = isOn === true
      this.persist()
    },
    // Main reads it at the moment of a close: nothing is sent.
    setCloseToTray(isOn): void {
      this.closeToTray = isOn === true
      this.persist()
    },
    // The launcher reads it at each summons.
    setQuickLookCompact(isOn): void {
      this.quickLookCompact = isOn === true
      this.persist()
    }
  }
}
