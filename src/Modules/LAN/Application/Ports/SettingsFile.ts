import type { LanSettings } from '../../Domain/Setting/LanSettings'

export interface SettingsFile {
  // The defaults, under this computer's name, for a file that is missing or corrupt.
  settings(computerName: string): LanSettings
  keep(settings: LanSettings): void
}
