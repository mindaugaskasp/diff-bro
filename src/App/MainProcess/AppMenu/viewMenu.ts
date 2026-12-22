import type { MenuItemConstructorOptions } from 'electron'
import { MENU_LOOK } from './menuLook'
import { MENU_ROWS } from './menuRows'
import { t } from '../Locale/t'
import { toggleQuickLook } from '../QuickLook/toggleQuickLook'

type Send = (action: string) => void

const SEPARATOR: MenuItemConstructorOptions = { type: 'separator' }

// The renderer's own View menu holds the same four.
function displayRows(send: Send): MenuItemConstructorOptions[] {
  const { row } = MENU_ROWS
  return [
    row(send, 'view.toggleStructure', 'CmdOrCtrl+Shift+D', 'toggle-structure'),
    row(send, 'view.toggleSplit', 'CmdOrCtrl+\\', 'toggle-split'),
    row(send, 'view.toggleWhitespace', null, 'toggle-whitespace'),
    row(send, 'view.toggleFocus', null, 'toggle-focus')
  ]
}

// Zoom scales the comparison, never the window, whose chrome it once pushed
// past the window's own minimum width.
function zoomRows(send: Send): MenuItemConstructorOptions[] {
  const { row } = MENU_ROWS
  return [
    row(send, 'view.zoomIn', 'CmdOrCtrl+=', 'zoom-in'),
    row(send, 'view.zoomOut', 'CmdOrCtrl+-', 'zoom-out'),
    row(send, 'view.resetZoom', 'CmdOrCtrl+0', 'zoom-reset')
  ]
}

// The keys are shown and never bound here: the global shortcut already answers them.
function quickLookRow(): MenuItemConstructorOptions {
  const accelerator = MENU_LOOK.current().quickLookKeys
  return {
    label: t('menu.view.quickLook'),
    click: toggleQuickLook,
    ...(accelerator === null ? {} : { accelerator, registerAccelerator: false })
  }
}

function windowRows(send: Send): MenuItemConstructorOptions[] {
  const { row } = MENU_ROWS
  return [
    quickLookRow(),
    row(send, 'view.mergeConflicts', 'CmdOrCtrl+Shift+K', 'merge-conflicts'),
    row(send, 'view.notifications', null, 'notifications')
  ]
}

export function viewMenu(send: Send, isDev: boolean): MenuItemConstructorOptions {
  const { row, group } = MENU_ROWS
  const look = MENU_LOOK.current()
  const sidebar = look.isSidebarHidden ? 'view.showSidebar' : 'view.hideSidebar'
  const theme = look.isDarkGround ? 'view.switchToLight' : 'view.switchToDark'
  return {
    label: t('menu.view.title'),
    submenu: [
      row(send, 'view.commandPalette', 'CmdOrCtrl+Shift+P', 'command-palette'),
      row(send, sidebar, 'CmdOrCtrl+B', 'toggle-sidebar'),
      SEPARATOR,
      group('view.display', displayRows(send)),
      row(send, theme, 'CmdOrCtrl+D', 'toggle-theme'),
      row(send, 'view.presentation', 'F5', 'toggle-presentation'),
      SEPARATOR,
      ...windowRows(send),
      SEPARATOR,
      group('view.zoom', zoomRows(send)),
      ...(isDev ? [SEPARATOR, { role: 'toggleDevTools' as const }] : [])
    ]
  }
}
