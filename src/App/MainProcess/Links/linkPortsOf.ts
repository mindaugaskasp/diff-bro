import type { LinkPorts } from '../../../Modules/Links/index'
import { fieldOf } from '../Legacy/fieldOf'
import type { LegacyMain } from '../Legacy/LegacyMain'

// The link routes' dialog and browser, lent by legacy main through the
// mail hand-off's lender: the dialog sits over the window that asked.
export function linkPortsOf(legacy: LegacyMain): LinkPorts {
  return {
    isConfirmed: async (caller, { message, detail }): Promise<boolean> => {
      const parent = legacy.mail.windowOf(fieldOf(caller, 'sender'))
      const answer = await legacy.mail.showMessageBox(parent, {
        type: 'question',
        buttons: [legacy.translate('dialog.openInBrowser'), legacy.translate('common.cancel')],
        defaultId: 0,
        cancelId: 1,
        message,
        detail
      })
      return fieldOf(answer, 'response') === 0
    },
    openExternal: legacy.mail.openExternal,
    translate: legacy.translate
  }
}
