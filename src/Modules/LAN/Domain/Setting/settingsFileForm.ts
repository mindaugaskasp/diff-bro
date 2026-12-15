import type { LanSettings } from './LanSettings'

// The settings as the file keeps them: under the names it has always had.
export function settingsFileForm(settings: LanSettings): Readonly<Record<string, unknown>> {
  const { isEnabled, isVisible, hasPopups, silencedUntil, name } = settings
  return { enabled: isEnabled, visible: isVisible, popups: hasPopups, silencedUntil, name }
}
