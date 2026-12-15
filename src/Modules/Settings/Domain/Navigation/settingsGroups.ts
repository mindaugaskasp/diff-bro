import type { SettingsGroup, SettingsPage } from './SettingsGroup'

interface Group extends SettingsGroup {
  readonly pages: readonly (SettingsPage & { readonly isWindowsOnly?: boolean })[]
}

const GROUPS: readonly Group[] = [
  {
    id: 'general',
    labelKey: 'settingsDialog.group.general',
    pages: [
      { id: 'appearance', labelKey: 'settingsDialog.tab.appearance' },
      { id: 'behaviour', labelKey: 'settingsDialog.tab.behaviour' },
      { id: 'tours', labelKey: 'settingsDialog.tab.tours' },
      { id: 'shortcuts', labelKey: 'settingsDialog.tab.shortcuts' },
      { id: 'desktop', labelKey: 'settingsDialog.tab.desktop', isWindowsOnly: true }
    ]
  },
  {
    id: 'integrations',
    labelKey: 'settingsDialog.group.integrations',
    pages: [
      { id: 'languages', labelKey: 'settingsDialog.tab.languages' },
      { id: 'claude', labelKey: 'settingsDialog.tab.claude' },
      { id: 'cli', labelKey: 'settingsDialog.tab.cli' },
      { id: 'email', labelKey: 'settingsDialog.tab.email' },
      { id: 'network', labelKey: 'settingsDialog.tab.network' }
    ]
  },
  {
    id: 'data',
    labelKey: 'settingsDialog.group.data',
    pages: [
      { id: 'storage', labelKey: 'settingsDialog.tab.storage' },
      { id: 'limits', labelKey: 'settingsDialog.tab.limits' },
      { id: 'logs', labelKey: 'settingsDialog.tab.logs' }
    ]
  }
]

// The pages of the settings in their groups, as this platform has them.
export function settingsGroups(isWindows: boolean): SettingsGroup[] {
  return GROUPS.map((group) => ({
    id: group.id,
    labelKey: group.labelKey,
    pages: group.pages
      .filter((page) => isWindows || page.isWindowsOnly !== true)
      .map(({ id, labelKey }) => ({ id, labelKey }))
  }))
}
