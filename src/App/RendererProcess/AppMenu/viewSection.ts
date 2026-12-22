import { MOD } from '../../../Shared/Ui/Keyboard/mod'
import { t } from '../../../Shared/Ui/Locale/t'
import type { AppMenuEntry, Dispatch } from './AppMenuEntry'
import { displayEntries } from './displayEntries'
import { menuEntry } from './menuEntry'
import type { MenuLook } from './MenuLook'
import { SEPARATOR } from './separator'
import { zoomEntries } from './zoomEntries'
import type { AppMenuSection } from './AppMenuSection'

const layoutEntries = (dispatch: Dispatch, look: MenuLook): readonly AppMenuEntry[] => [
  {
    ...menuEntry(dispatch, {
      key: 'menu.view.commandPalette',
      action: 'command-palette',
      keys: `${MOD}+Shift+P`
    }),
    ['paletteHidden']: true
  },
  menuEntry(dispatch, {
    key: look.isSidebarHidden ? 'menu.view.showSidebar' : 'menu.view.hideSidebar',
    action: 'toggle-sidebar',
    keys: `${MOD}+B`
  }),
  SEPARATOR,
  { label: t('menu.view.display'), items: displayEntries(dispatch) },
  menuEntry(dispatch, {
    key: look.isDarkGround ? 'menu.view.switchToLight' : 'menu.view.switchToDark',
    action: 'toggle-theme',
    keys: `${MOD}+D`
  }),
  menuEntry(dispatch, { key: 'menu.view.presentation', action: 'toggle-presentation', keys: 'F5' })
]

const panelEntries = (dispatch: Dispatch, look: MenuLook): readonly AppMenuEntry[] => [
  {
    label: t('menu.view.quickLook'),
    keys: look.quickLookKeys,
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

export const viewSection = (dispatch: Dispatch, look: MenuLook): AppMenuSection => ({
  id: 'view',
  label: t('menu.view.title'),
  items: [
    ...layoutEntries(dispatch, look),
    SEPARATOR,
    ...panelEntries(dispatch, look),
    SEPARATOR,
    { label: t('menu.view.zoom'), items: zoomEntries(dispatch) },
    ...developerEntries()
  ]
})
