import { BrowserWindow, dialog, shell } from 'electron'
import { encodePublicKey, guardedByIdentity } from '../../../Modules/Sharing/index'
import { isSafeMailtoUrl } from './isSafeMailtoUrl'
import type { LegacyMail } from '../Legacy/LegacyMain'
import { SHARING_LENT } from '../Sharing/sharingLent'

// What the Mail module is lent: Sharing's trust store, sealer and identity
// key, the App shell's link policy, and Electron's dialog and shell. Nothing
// here opens a socket.
export const mailLent: LegacyMail = {
  addressesFor: SHARING_LENT.addressesFor,
  sealAndWrite: SHARING_LENT.sealAndWrite,
  ['getIdentity']: SHARING_LENT.getIdentity,
  pubWithLabel: SHARING_LENT.pubWithLabel,
  keyFileBasename: SHARING_LENT.keyFileBasename,
  encodePublicKey,
  guardIdentity: guardedByIdentity,
  isSafeMailtoUrl,
  windowOf: (sender) => BrowserWindow.getAllWindows().find((open) => open.webContents === sender),
  // Looked up at call time: e2e replaces these three on Electron's own objects.
  showMessageBox: async (parent, options) => {
    const asking = BrowserWindow.getAllWindows().find((open) => open === parent)
    return asking ? dialog.showMessageBox(asking, options) : dialog.showMessageBox(options)
  },
  openExternal: async (url) => shell.openExternal(url),
  showItemInFolder: (path): void => {
    shell.showItemInFolder(path)
  }
}
