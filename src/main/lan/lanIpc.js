// What the LAN module is lent: Sharing's identity, trust store and sealing,
// and Electron's windows and clipboard. No socket is opened here.
import { app, BrowserWindow, clipboard } from 'electron'
import { execFile } from 'child_process'
import { hostname } from 'os'
import { join } from 'path'
import { promisify } from 'util'
import { SHARING_LENT } from '../../App/Main/sharingLent'
import {
  openSealedWith,
  pairingKeyText,
  parsePairingKey,
  sealEntry,
  ttlRefusal as ttlError
} from '../../Modules/Sharing/index'
import { VAULT } from '../../App/Main/vault'
import { entriesOf, isSecretEntry, parsedStore as parseStore } from '../../Modules/Vault/index'
import { appendLog } from '../../App/Main/appendLog'

export const lanLent = {
  getIdentity: SHARING_LENT.getIdentity,
  decryptionIdentities: SHARING_LENT.decryptionIdentities,
  readTrusted: SHARING_LENT.readTrusted,
  storeTrusted: SHARING_LENT.storeTrusted,
  removeTrusted: SHARING_LENT.removeTrusted,
  checkedTrustedName: SHARING_LENT.checkedTrustedName,
  pairingKeyText,
  parsePairingKey,
  sealEntry,
  openSealedWith,
  ttlError,
  isSecretSnippet: (id) =>
    entriesOf(parseStore(VAULT.storeText('snippets'))).some((e) => e.id === id && isSecretEntry(e)),
  profileFile: (name) => join(app.getPath('userData'), name),
  platform: process.platform,
  env: process.env,
  hostname,
  run: async (cmd, args) => (await promisify(execFile)(cmd, args)).stdout,
  clipboardText: () => clipboard.readText(),
  tellWindows: (channel, payload) => {
    for (const w of BrowserWindow.getAllWindows()) w.webContents.send(channel, payload)
  },
  appendLog,
  onIdentityPersisted: SHARING_LENT.onIdentityPersisted
}
