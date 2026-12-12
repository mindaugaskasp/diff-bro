// What the Mail module (src/Modules/Mail) is lent by the parts of main that are
// still legacy. The trust store, the sealer and the identity key are Sharing's;
// the link policy is the App shell's. Nothing here opens a socket.
import { BrowserWindow, dialog, shell } from 'electron'
import { isSafeMailtoUrl } from './linkPolicy'
import { addressesFor } from './trustedKeys'
import { sealAndWrite } from './shareExport'
import { encodePublicKey, guardedByIdentity as guardIdentity } from '../Modules/Sharing/index'
import { getIdentity, keyFileBasename, pubWithLabel } from './share'

export const mailLent = {
  addressesFor,
  sealAndWrite,
  getIdentity,
  pubWithLabel,
  keyFileBasename,
  encodePublicKey,
  guardIdentity,
  isSafeMailtoUrl,
  windowOf: (sender) => BrowserWindow.fromWebContents(sender) ?? undefined,
  // Looked up at call time: e2e replaces these three on Electron's own objects.
  showMessageBox: (parent, options) => dialog.showMessageBox(parent, options),
  openExternal: (url) => shell.openExternal(url),
  showItemInFolder: (path) => shell.showItemInFolder(path)
}
