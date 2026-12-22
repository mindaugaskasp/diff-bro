import type { MenuItemConstructorOptions } from 'electron'
import { t } from '../Locale/t'
import { MENU_ROWS } from './menuRows'

type Send = (action: string) => void

const searchRows = (send: Send): MenuItemConstructorOptions[] => [
  MENU_ROWS.row(send, 'tools.search', null, 'tools-palette'),
  { type: 'separator' }
]

// The Tools panel's groups and each tile's own name, so the menu and the panel agree.
export function toolsMenu(send: Send): MenuItemConstructorOptions {
  const { labelledRow, group } = MENU_ROWS
  return {
    label: t('menu.tools.title'),
    submenu: [
      ...searchRows(send),
      group('tools.encode', [
        labelledRow(send, t('tools.base64.name'), 'CmdOrCtrl+Shift+B', 'tools-base64'),
        labelledRow(send, t('tools.url.name'), null, 'tools-url')
      ]),
      group('tools.format', [
        labelledRow(send, t('tools.json.name'), 'CmdOrCtrl+Shift+J', 'tools-json'),
        labelledRow(send, t('tools.xml.name'), 'CmdOrCtrl+Shift+M', 'tools-xml'),
        labelledRow(send, t('tools.lines.name'), 'CmdOrCtrl+Shift+R', 'tools-lines')
      ]),
      group('tools.generate', [
        labelledRow(send, t('tools.uuid.name'), 'CmdOrCtrl+Shift+U', 'tools-uuid'),
        labelledRow(send, t('tools.epoch.name'), null, 'tools-epoch'),
        labelledRow(send, t('tools.hash.name'), null, 'tools-hash')
      ]),
      group('tools.inspect', [
        labelledRow(send, t('tools.jwt.name'), null, 'tools-jwt'),
        labelledRow(send, t('tools.regex.name'), null, 'tools-regex')
      ]),
      group('tools.secure', [
        labelledRow(send, t('tools.crypt.name'), 'CmdOrCtrl+Shift+X', 'tools-crypt')
      ])
    ]
  }
}
