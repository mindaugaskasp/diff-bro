import type { LanSettings } from './LanSettings'
import { shownComputerName } from './shownComputerName'

// Sharing is on from the first run, under this computer's own name.
export function defaultSettings(computerName: unknown): LanSettings {
  return {
    isEnabled: true,
    isVisible: true,
    hasPopups: true,
    silencedUntil: 0,
    name: shownComputerName(computerName)
  }
}
