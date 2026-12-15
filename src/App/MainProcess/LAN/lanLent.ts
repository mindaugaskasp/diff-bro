import { BrowserWindow, app, clipboard } from 'electron'
import { execFile } from 'node:child_process'
import { hostname } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import {
  openSealedWith,
  pairingKeyText,
  parsePairingKey,
  sealEntry,
  ttlRefusal
} from '../../../Modules/Sharing/index'
import { appendLog } from '../ErrorLog/appendLog'
import { isSecretSnippet } from '../Vault/isSecretSnippet'
import type { LegacyLan } from './LegacyLan'
import { SEALING_INPUTS } from '../Sharing/sealingInputs'
import { SHARING_LENT } from '../Sharing/sharingLent'

const runFile = promisify(execFile)

function keyTextOf(pub: unknown): string {
  if (typeof pub !== 'object' || pub === null) throw new Error('not a public key')
  return pairingKeyText(pub)
}

// What the LAN module is lent: Sharing's identity, trust store and sealing,
// and Electron's windows and clipboard. No socket is opened here.
export const lanLent: LegacyLan = {
  ['getIdentity']: SHARING_LENT.getIdentity,
  decryptionIdentities: SHARING_LENT.decryptionIdentities,
  ['readTrusted']: SHARING_LENT.readTrusted,
  storeTrusted: SHARING_LENT.storeTrusted,
  removeTrusted: SHARING_LENT.removeTrusted,
  checkedTrustedName: SHARING_LENT.checkedTrustedName,
  pairingKeyText: keyTextOf,
  parsePairingKey,
  sealEntry: (entry, sender, recipients) =>
    sealEntry(entry, SEALING_INPUTS.signerOf(sender), recipients),
  openSealedWith: (sealed, identities, trusted) =>
    openSealedWith(sealed, SEALING_INPUTS.readersOf(identities), SEALING_INPUTS.signersOf(trusted)),
  ttlError: ttlRefusal,
  isSecretSnippet,
  profileFile: (name) => join(app.getPath('userData'), name),
  platform: process.platform,
  env: process.env,
  hostname,
  run: async (file, args) => (await runFile(file, args)).stdout,
  clipboardText: () => clipboard.readText(),
  tellWindows: (channel, told): void => {
    for (const open of BrowserWindow.getAllWindows()) open.webContents.send(channel, told)
  },
  appendLog,
  onIdentityPersisted: SHARING_LENT.onIdentityPersisted
}
