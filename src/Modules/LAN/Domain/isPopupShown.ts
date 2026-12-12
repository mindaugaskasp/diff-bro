import type { LanSettings } from './LanSettings'

export function isPopupShown(settings: LanSettings, now: number): boolean {
  return settings.hasPopups && settings.silencedUntil <= now
}
