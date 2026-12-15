import { isInRunPane } from '../../../Modules/Runner/renderer'
import { isSnippetTab } from '../../../Modules/Tabs/renderer'
import type { CommandRow } from './CommandRow'
import type { CommandStores } from './CommandStores'

const SETTINGS_PAGES: readonly (readonly [string, string | null])[] = [
  ['settings', null],
  ['settings-cli', 'cli'],
  ['settings-tours', 'tours']
]

// Zoom belongs to the document, not to the window; a focused run output zooms alone.
const ZOOMS: readonly (readonly [string, number])[] = [
  ['zoom-in', 1],
  ['zoom-out', -1],
  ['zoom-reset', 0]
]

export const CHROME_COMMANDS: readonly CommandRow[] = [
  {
    action: 'notifications',
    run: ({ lan }: CommandStores): void => {
      lan.toggleBell()
    }
  },
  // Only while git walks: after it, there is no session to show.
  {
    action: 'merge-conflicts',
    run: ({ conflicts }: CommandStores): void => {
      if (conflicts.isLive) conflicts.show()
    }
  },
  {
    action: 'toggle-sidebar',
    run: ({ settings }: CommandStores): void => {
      settings.setSidebarCollapsed(!settings.sidebarCollapsed)
    }
  },
  // An empty pane presented hides every control and shows no way back.
  {
    action: 'toggle-presentation',
    run: ({ ui: shell, diff, tabs }: CommandStores): void => {
      if (shell.presenting || diff.isReady() || isSnippetTab(tabs.activeTab))
        void shell.togglePresenting()
    }
  },
  {
    action: 'toggle-theme',
    run: ({ settings }: CommandStores): void => {
      settings.toggleTheme()
    }
  },
  ...ZOOMS.map(([action, direction]): CommandRow => ({
    action,
    run: ({ ui: shell }: CommandStores): void => {
      if (isInRunPane(document.activeElement)) shell.zoomOutput(direction)
      else shell.zoomDiff(direction)
    }
  })),
  ...SETTINGS_PAGES.map(([action, page]): CommandRow => ({
    action,
    run: ({ ui: shell }: CommandStores): void => {
      if (page === null) shell.openSettings()
      else shell.openSettings(page)
    }
  })),
  {
    action: 'command-palette',
    run: ({ ui: shell }: CommandStores): void => {
      shell.$patch({ paletteScope: 'all', ['showCommandPalette']: true })
    }
  },
  {
    action: 'shortcuts',
    run: ({ ui: shell }: CommandStores): void => {
      shell.$patch({ ['showShortcutsDialog']: true })
    }
  }
]
