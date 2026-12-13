import type { MenuItemConstructorOptions } from 'electron'
import { t } from '../Locale/t'
import { MENU_ROWS } from './menuRows'

export function securityMenu(send: (action: string) => void): MenuItemConstructorOptions {
  const { row, group } = MENU_ROWS
  return {
    label: t('menu.security.title'),
    submenu: [
      group('security.myKey', [
        row(send, 'security.sharePublicKey', null, 'export-pubkey'),
        row(send, 'security.replaceKey', null, 'rotate-key')
      ]),
      group('security.trustedKeys', [row(send, 'security.addTrustedKey', null, 'add-trusted-key')]),
      { type: 'separator' },
      group('security.configuration', [
        row(send, 'security.backUp', null, 'config-backup'),
        row(send, 'security.restore', null, 'config-restore')
      ])
    ]
  }
}
