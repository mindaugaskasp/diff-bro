import type { MenuItemConstructorOptions } from 'electron'
import { t } from '../Locale/t'
import { MENU_ROWS } from './menuRows'

// The Tools panel's groups, so the menu and the panel agree.
export function toolsMenu(send: (action: string) => void): MenuItemConstructorOptions {
  const { row, group } = MENU_ROWS
  return {
    label: t('menu.tools.title'),
    submenu: [
      group('tools.encode', [
        row(send, 'tools.base64', 'CmdOrCtrl+Shift+B', 'tools-base64'),
        row(send, 'tools.url', null, 'tools-url')
      ]),
      group('tools.format', [
        row(send, 'tools.json', 'CmdOrCtrl+Shift+J', 'tools-json'),
        row(send, 'tools.xml', 'CmdOrCtrl+Shift+M', 'tools-xml'),
        row(send, 'tools.lines', 'CmdOrCtrl+Shift+R', 'tools-lines')
      ]),
      group('tools.generate', [
        row(send, 'tools.uuid', 'CmdOrCtrl+Shift+U', 'tools-uuid'),
        row(send, 'tools.epoch', null, 'tools-epoch'),
        row(send, 'tools.checksum', null, 'tools-hash')
      ]),
      group('tools.inspect', [
        row(send, 'tools.jwt', null, 'tools-jwt'),
        row(send, 'tools.regex', null, 'tools-regex')
      ]),
      group('tools.secure', [row(send, 'tools.encryptDecrypt', 'CmdOrCtrl+Shift+X', 'tools-crypt')])
    ]
  }
}
