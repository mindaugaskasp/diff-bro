import { t } from '../../../Shared/Ui/Locale/t'
import type { Dispatch } from './AppMenuEntry'
import { menuEntry } from './menuEntry'
import { SEPARATOR } from './separator'
import type { AppMenuSection } from './AppMenuSection'

export const helpSection = (dispatch: Dispatch): AppMenuSection => ({
  id: 'help',
  label: t('menu.help.title'),
  items: [
    { label: `Diff Bro v${window.api.appVersion}`, ['info']: true },
    SEPARATOR,
    menuEntry(dispatch, { key: 'menu.help.shortcuts', action: 'shortcuts' }),
    menuEntry(dispatch, { key: 'menu.help.tours', action: 'settings-tours' }),
    menuEntry(dispatch, { key: 'menu.help.terminal', action: 'settings-cli' }),
    SEPARATOR,
    {
      label: t('menu.help.reportIssue'),
      run: (): void => {
        void window.api.reportIssue()
      }
    }
  ]
})
