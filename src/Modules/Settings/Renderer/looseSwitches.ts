import type { LooseSwitches, SettingsSelf } from './SettingsStore'

export function looseSwitches(): LooseSwitches & ThisType<SettingsSelf> {
  return {
    setShowRowTags(isOn): void {
      this.showRowTags = Boolean(isOn)
      this.persist()
    },
    setNestMultiTag(isOn): void {
      this.nestMultiTag = Boolean(isOn)
      this.persist()
    },
    setRotateThemeDaily(isOn): void {
      this.rotateThemeDaily = Boolean(isOn)
      this.persist()
    },
    setShutterSound(isOn): void {
      this.shutterSound = Boolean(isOn)
      this.persist()
    },
    setRestoreSession(isOn): void {
      this.restoreSession = Boolean(isOn)
      this.persist()
    },
    setMaximizeDialogs(isOn): void {
      this.maximizeDialogs = Boolean(isOn)
      this.persist()
    }
  }
}
