import type { LanSettings } from '../Setting/LanSettings'

export function isPopupShown(settings: LanSettings, now: number): boolean {
  return settings.hasPopups && settings.silencedUntil <= now
}
