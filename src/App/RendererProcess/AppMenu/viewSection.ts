import { MOD } from '../../../Shared/Ui/Keyboard/mod'
import { t } from '../../../Shared/Ui/Locale/t'
import type { AppMenuEntry, AppMenuSection, Dispatch } from './AppMenuEntry'
import { displayEntries } from './displayEntries'
import { menuEntry } from './menuEntry'
import { SEPARATOR } from './separator'
import { zoomEntries } from './zoomEntries'

const layoutEntries = (dispatch: Dispatch): readonly AppMenuEntry[] => [
  {
    ...menuEntry(dispatch, {
      key: 'menu.view.commandPalette',
      action: 'command-palette',
      keys: `${MOD}+Shift+P`
    }),
    ['paletteHidden']: true
  },
  menuEntry(dispatch, {
    key: 'menu.view.toggleSidebar',
    action: 'toggle-sidebar',
    keys: `${MOD}+B`
  }),
  SEPARATOR,
  { label: t('menu.view.display'), items: displayEntries(dispatch) },
  menuEntry(dispatch, { key: 'menu.view.toggleTheme', action: 'toggle-theme', keys: `${MOD}+D` }),
  menuEntry(dispatch, { key: 'menu.view.presentation', action: 'toggle-presentation', keys: 'F5' })
]

const panelEntries = (dispatch: Dispatch): readonly AppMenuEntry[] => [
  // No keys shown: the binding is the reader's to change in Settings.
  {
    label: t('menu.view.quickLook'),
    run: (): void => {
      void window.api.quickLookToggle()
    }
  },
  menuEntry(dispatch, {
    key: 'menu.view.mergeConflicts',
    action: 'merge-conflicts',
    keys: `${MOD}+Shift+K`
  }),
  menuEntry(dispatch, { key: 'menu.view.notifications', action: 'notifications' })
]

const developerEntries = (): readonly AppMenuEntry[] => [
  { ['sep']: true, ['devOnly']: true },
  {
    label: t('menu.view.devTools'),
    ['devOnly']: true,
    ['paletteHidden']: true,
    run: (): void => {
      void window.api.toggleDevTools()
    }
  }
]

export const viewSection = (dispatch: Dispatch): AppMenuSection => ({
  id: 'view',
  label: t('menu.view.title'),
  items: [
    ...layoutEntries(dispatch),
    SEPARATOR,
    ...panelEntries(dispatch),
    SEPARATOR,
    { label: t('menu.view.zoom'), items: zoomEntries(dispatch) },
    ...developerEntries()
  ]
})
