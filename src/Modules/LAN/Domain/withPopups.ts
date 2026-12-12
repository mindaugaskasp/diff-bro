import type { LanSettings } from './LanSettings'

// Turning notifications back on ends any silence that was running.
export function withPopups(settings: LanSettings, hasPopups: boolean): LanSettings {
  return { ...settings, hasPopups, silencedUntil: hasPopups ? 0 : settings.silencedUntil }
}
