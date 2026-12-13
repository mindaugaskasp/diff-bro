import { dialog } from 'electron'
import { t } from '../Locale/t'

const CONTINUE = 1

// A shim on PATH and git's global config both put something outside the app,
// so main asks first: a compromised renderer must not install persistence
// silently.
export async function isContinueConfirmed(message: string, detail: string): Promise<boolean> {
  const { response } = await dialog.showMessageBox({
    type: 'question',
    buttons: [t('common.cancel'), t('dialog.continue')],
    defaultId: CONTINUE,
    cancelId: 0,
    message,
    detail
  })
  return response === CONTINUE
}
