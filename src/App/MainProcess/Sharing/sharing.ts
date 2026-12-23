import { clipboard, safeStorage } from 'electron'
import { isValidEmail, normalizeEmail } from '../../../Modules/Mail/index'
import { startSharing } from '../../../Modules/Sharing/index'
import { BACKUP_ARCHIVE } from '../Backup/backupArchive'
import { COMPARISON } from '../Comparison/comparison'
import { FILE_KIND_DIALOGS } from './fileKindDialogs'
import { isQuestionConfirmed } from './isQuestionConfirmed'
import { t } from '../Locale/t'
import { isKeychainProtecting } from '../Security/isKeychainProtecting'
import { VAULT } from '../Vault/vault'

// Electron's keychain, dialogs and clipboard, the storage folder, the read
// gate, the Mail module's rules for an address and the Backup module's
// archive. The rest of main reaches Sharing here.
export const SHARING = startSharing({
  fileAt: (name) => VAULT.fileAt(name),
  keychain: {
    isAvailable: isKeychainProtecting,
    wrap: (text) => safeStorage.encryptString(text),
    unwrap: (wrapped) => safeStorage.decryptString(Buffer.from(wrapped))
  },
  desktop: {
    ...FILE_KIND_DIALOGS,
    clipboardText: () => clipboard.readText(),
    copyText: (text) => clipboard.writeText(text),
    canRead: (path) => COMPARISON.mayReadPath(path),
    isConfirmed: isQuestionConfirmed
  },
  addresses: { isValid: isValidEmail, normalizedEmail: normalizeEmail },
  archive: BACKUP_ARCHIVE.archive,
  translate: t
})
