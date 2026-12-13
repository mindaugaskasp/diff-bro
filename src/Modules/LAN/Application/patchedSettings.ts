import type { LanSettings } from '../Domain/Setting/LanSettings'
import { normalizedSettings } from '../Domain/Setting/normalizedSettings'
import { settingsFileForm } from '../Domain/Setting/settingsFileForm'
import { withPopups } from '../Domain/Notification/withPopups'
import type { SettingsPatch } from './SettingsPatch'

// Only what was given changes. A name is trimmed and cut like any saved one,
// and turning notifications back on ends a silence.
export function patchedSettings(
  current: LanSettings,
  patch: SettingsPatch,
  computerName: string
): LanSettings {
  const { isEnabled, isVisible, hasPopups, name } = patch
  const given = Object.entries({ enabled: isEnabled, visible: isVisible, popups: hasPopups, name })
  const changes = Object.fromEntries(given.filter(([, wanted]) => wanted !== undefined))
  const next = normalizedSettings({ ...settingsFileForm(current), ...changes }, computerName)
  return hasPopups === undefined ? next : withPopups(next, hasPopups)
}
