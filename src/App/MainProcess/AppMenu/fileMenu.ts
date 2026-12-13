import { type MenuItemConstructorOptions, app } from 'electron'
import { MENU_ROWS } from './menuRows'
import { t } from '../Locale/t'

type Send = (action: string) => void

const SEPARATOR: MenuItemConstructorOptions = { type: 'separator' }

function transferRows(send: Send): MenuItemConstructorOptions[] {
  const { row, group } = MENU_ROWS
  return [
    group('file.import', [
      row(send, 'file.importShared', 'CmdOrCtrl+I', 'import-shared'),
      row(send, 'file.importSnippets', null, 'import-snippets')
    ]),
    group('file.export', [
      row(send, 'file.exportHtml', null, 'export-html'),
      row(send, 'file.exportImage', null, 'export-image'),
      row(send, 'file.exportSnippetFile', 'CmdOrCtrl+Alt+S', 'save-snippet-as-file'),
      row(send, 'file.exportAllSnippets', null, 'export-snippets')
    ])
  ]
}

function documentRows(send: Send): MenuItemConstructorOptions[] {
  const { row } = MENU_ROWS
  return [
    row(send, 'file.openLeft', 'CmdOrCtrl+1', 'open-left'),
    row(send, 'file.openRight', 'CmdOrCtrl+2', 'open-right'),
    row(send, 'file.openAsSnippet', 'CmdOrCtrl+O', 'open-file-as-snippet'),
    SEPARATOR,
    row(send, 'file.save', 'CmdOrCtrl+S', 'save'),
    row(send, 'file.share', 'CmdOrCtrl+E', 'share-current'),
    ...transferRows(send),
    SEPARATOR,
    row(send, 'file.newComparison', 'CmdOrCtrl+Shift+T', 'tab-new'),
    row(send, 'file.newSnippet', null, 'open-new-snippet'),
    row(send, 'file.closeComparison', 'CmdOrCtrl+Shift+W', 'tab-close')
  ]
}

export function fileMenu(send: Send, isMac: boolean): MenuItemConstructorOptions {
  return {
    label: t('menu.file.title'),
    submenu: [
      ...documentRows(send),
      SEPARATOR,
      MENU_ROWS.row(send, 'file.settings', 'CmdOrCtrl+,', 'settings'),
      SEPARATOR,
      ...(isMac ? [{ role: 'close' as const }] : []),
      // Quits outright: closing the window only hides it, to the tray or the Dock.
      {
        label: t('menu.file.exit'),
        click: (): void => {
          app.quit()
        }
      }
    ]
  }
}
