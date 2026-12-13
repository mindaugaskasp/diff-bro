// What the Sharing module is lent: Electron's keychain, dialogs and clipboard,
// the storage folder, the read gate, the Mail module's rules for an address and
// the Backup module's archive. The rest of legacy main reaches Sharing here.
import { clipboard, dialog, safeStorage } from 'electron'
import { VAULT } from '../App/Main/vault'
import { isValidEmail, normalizeEmail } from '../Modules/Mail/index'
import { keyFileName, startSharing } from '../Modules/Sharing/index'
import { COMPARISON } from '../App/Main/comparison'
import { t } from '../App/Main/t'

const backup = {}
/** @param {object} lent  the Backup module, which is started after this */
export const lendBackup = (lent) => Object.assign(backup, lent)

const filtersOf = (kind) => [{ name: kind.filterName, extensions: [kind.extension] }]

export const sharing = startSharing({
  fileAt: (name) => VAULT.fileAt(name),
  keychain: {
    isAvailable: () => safeStorage.isEncryptionAvailable(),
    wrap: (text) => safeStorage.encryptString(text),
    unwrap: (wrapped) => safeStorage.decryptString(Buffer.from(wrapped))
  },
  desktop: {
    pickFile: async (kind) => {
      const { canceled, filePaths } = await dialog.showOpenDialog({
        title: kind.title,
        properties: ['openFile'],
        filters: filtersOf(kind)
      })
      return canceled || !filePaths.length ? null : filePaths[0]
    },
    saveFile: async (kind) => {
      const { canceled, filePath } = await dialog.showSaveDialog({
        title: kind.title,
        defaultPath: kind.defaultName,
        filters: filtersOf(kind)
      })
      return canceled || !filePath ? null : filePath
    },
    clipboardText: () => clipboard.readText(),
    copyText: (text) => clipboard.writeText(text),
    canRead: (path) => COMPARISON.mayReadPath(path)
  },
  addresses: { isValid: isValidEmail, normalizedEmail: normalizeEmail },
  archive: {
    sealConfig: (bundle, passphrase) => backup.sealConfig(bundle, passphrase),
    openConfig: (blob, passphrase) => backup.openConfig(blob, passphrase),
    zipArchive: (target, blob) => backup.zipArchive(target, blob)
  },
  translate: t
})

export const getIdentity = () => sharing.identity()
export const decryptionIdentities = () => sharing.openingIdentities()
export const pubWithLabel = (label) => sharing.namedPublicKey(label)
export const keyFileBasename = keyFileName
export const readTrusted = () => sharing.trustedKeys()
export const storeTrusted = (key, fp, label) => sharing.storeTrusted(key, fp, label || fp)
export const checkedTrustedName = (fp, label) => sharing.checkedTrustedName(fp, label)
export const addressesFor = (fingerprints) => sharing.addressesFor(fingerprints)
export const onIdentityPersisted = (listener) => sharing.onIdentityChanged(listener)

export async function removeTrusted(fp) {
  const isRemoved = await sharing.isTrustRemoved(fp)
  return isRemoved ? { ok: true } : { ok: false, error: 'unknown-recipient' }
}

export const sealAndWrite = ({ entry, recipientFps, identity }) =>
  sharing.sealAndWrite({ entry, fingerprints: recipientFps, identity })
