// What the LAN module is lent: Sharing's identity, trust store and sealing,
// and Electron's windows and clipboard. No socket is opened here.
import { app, BrowserWindow, clipboard } from 'electron'
import { execFile } from 'child_process'
import { hostname } from 'os'
import { join } from 'path'
import { promisify } from 'util'
import { decryptionIdentities, getIdentity } from '../share'
import { checkedTrustedName, readTrusted, removeTrusted, storeTrusted } from '../trustedKeys'
import {
  openSealedWith,
  pairingKeyText,
  parsePairingKey,
  sealEntry,
  ttlRefusal as ttlError
} from '../../Modules/Sharing/index'
import { readSnippetStore } from '../appData'
import { entriesOf, isSecretEntry, parsedStore as parseStore } from '../../Modules/Vault/index'
import { appendLog } from '../logger'
import { onIdentityPersisted } from '../identityEvents'

export const lanLent = {
  getIdentity,
  decryptionIdentities,
  readTrusted,
  storeTrusted,
  removeTrusted,
  checkedTrustedName,
  pairingKeyText,
  parsePairingKey,
  sealEntry,
  openSealedWith,
  ttlError,
  isSecretSnippet: (id) =>
    entriesOf(parseStore(readSnippetStore())).some((e) => e.id === id && isSecretEntry(e)),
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
  onIdentityPersisted
}
