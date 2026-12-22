import { t } from '../../../Shared/Ui/Locale/t'
import type { Dispatch } from './AppMenuEntry'
import { menuEntry } from './menuEntry'
import { SEPARATOR } from './separator'
import type { AppMenuSection } from './AppMenuSection'

export const securitySection = (dispatch: Dispatch): AppMenuSection => ({
  id: 'security',
  label: t('menu.security.title'),
  items: [
    {
      label: t('menu.security.myKey'),
      items: [
        menuEntry(dispatch, { key: 'menu.security.sharePublicKey', action: 'export-pubkey' }),
        menuEntry(dispatch, { key: 'menu.security.replaceKey', action: 'rotate-key' })
      ]
    },
    menuEntry(dispatch, { key: 'menu.security.addTrustedKey', action: 'add-trusted-key' }),
    SEPARATOR,
    {
      label: t('menu.security.configuration'),
      items: [
        menuEntry(dispatch, { key: 'menu.security.backUp', action: 'config-backup' }),
        menuEntry(dispatch, { key: 'menu.security.restore', action: 'config-restore' })
      ]
    }
  ]
})
