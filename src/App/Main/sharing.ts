import { clipboard, safeStorage } from 'electron'
import { isValidEmail, normalizeEmail } from '../../Modules/Mail/index'
import { startSharing } from '../../Modules/Sharing/index'
import { BACKUP_ARCHIVE } from './backupArchive'
import { COMPARISON } from './comparison'
import { FILE_KIND_DIALOGS } from './fileKindDialogs'
import { t } from './t'
import { VAULT } from './vault'

// Electron's keychain, dialogs and clipboard, the storage folder, the read
// gate, the Mail module's rules for an address and the Backup module's
// archive. The rest of main reaches Sharing here.
export const SHARING = startSharing({
  fileAt: (name) => VAULT.fileAt(name),
  keychain: {
    isAvailable: () => safeStorage.isEncryptionAvailable(),
    wrap: (text) => safeStorage.encryptString(text),
    unwrap: (wrapped) => safeStorage.decryptString(Buffer.from(wrapped))
  },
  desktop: {
    ...FILE_KIND_DIALOGS,
    clipboardText: () => clipboard.readText(),
    copyText: (text): void => {
      clipboard.writeText(text)
    },
    canRead: (path) => COMPARISON.mayReadPath(path)
  },
  addresses: { isValid: isValidEmail, normalizedEmail: normalizeEmail },
  archive: BACKUP_ARCHIVE.archive,
  translate: t
})
