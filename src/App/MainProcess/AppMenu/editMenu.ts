import type { MenuItemConstructorOptions } from 'electron'
import { t } from '../Locale/t'
import { MENU_ROWS } from './menuRows'

// macOS routes the clipboard's shortcuts through the app menu, so a text
// input needs these roles there; Chromium handles them elsewhere.
const MAC_EDITING: MenuItemConstructorOptions[] = [
  { role: 'undo' },
  { role: 'redo' },
  { type: 'separator' },
  { role: 'cut' },
  { role: 'copy' },
  { role: 'paste' },
  { role: 'selectAll' },
  { type: 'separator' }
]

export function editMenu(
  send: (action: string) => void,
  isMac: boolean
): MenuItemConstructorOptions {
  const { row, group } = MENU_ROWS
  return {
    label: t('menu.edit.title'),
    submenu: [
      ...(isMac ? MAC_EDITING : []),
      row(send, 'edit.swapSides', 'CmdOrCtrl+Shift+S', 'swap'),
      group('edit.copy', [
        row(send, 'edit.copyPatch', 'CmdOrCtrl+Shift+C', 'copy-diff'),
        row(send, 'edit.copyFile', 'CmdOrCtrl+Shift+F', 'copy-diff-file'),
        // Shift over the digit that opens that side.
        row(send, 'edit.copyLeft', 'CmdOrCtrl+Shift+1', 'copy-left'),
        row(send, 'edit.copyRight', 'CmdOrCtrl+Shift+2', 'copy-right')
      ]),
      row(send, 'edit.applyPatch', null, 'apply-patch'),
      { type: 'separator' },
      row(send, 'edit.nextChange', 'F7', 'next-change'),
      row(send, 'edit.previousChange', 'Shift+F7', 'previous-change'),
      { type: 'separator' },
      row(send, 'edit.pasteMode', 'CmdOrCtrl+T', 'toggle-paste')
    ]
  }
}
