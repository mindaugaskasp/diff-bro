// What the Mail module (src/Modules/Mail) is lent by legacy main. The trust
// store, the sealer and the identity key are Sharing's, reached through its
// lender; the link policy is the App shell's. Nothing here opens a socket.
import { BrowserWindow, dialog, shell } from 'electron'
import { isSafeMailtoUrl } from '../App/Main/isSafeMailtoUrl'
import { encodePublicKey, guardedByIdentity as guardIdentity } from '../Modules/Sharing/index'
import { SHARING_LENT } from '../App/Main/sharingLent'

export const mailLent = {
  addressesFor: SHARING_LENT.addressesFor,
  sealAndWrite: SHARING_LENT.sealAndWrite,
  getIdentity: SHARING_LENT.getIdentity,
  pubWithLabel: SHARING_LENT.pubWithLabel,
  keyFileBasename: SHARING_LENT.keyFileBasename,
  encodePublicKey,
  guardIdentity,
  isSafeMailtoUrl,
  windowOf: (sender) => BrowserWindow.fromWebContents(sender) ?? undefined,
  // Looked up at call time: e2e replaces these three on Electron's own objects.
  showMessageBox: (parent, options) => dialog.showMessageBox(parent, options),
  openExternal: (url) => shell.openExternal(url),
  showItemInFolder: (path) => shell.showItemInFolder(path)
}
