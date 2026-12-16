import { app, dialog, safeStorage, shell } from 'electron'
import { startVault } from '../../../Modules/Vault/index'
import { BACKUP_OFFER } from '../Backup/backupOffer'
import { t } from '../Locale/t'
import { isKeychainProtecting } from '../Security/isKeychainProtecting'

async function pickFolder(title: string): Promise<string | null> {
  const picked = await dialog.showOpenDialog({
    title,
    properties: ['openDirectory', 'createDirectory']
  })
  return picked.canceled ? null : (picked.filePaths[0] ?? null)
}

function relaunch(): void {
  app.relaunch()
  app.exit(0)
}

// Electron's profile folder, keychain, dialogs and shell. Both processes start
// it here: the app, and `diffbro mcp`.
export const VAULT = startVault({
  profile: () => app.getPath('userData'),
  keychain: {
    isAvailable: isKeychainProtecting,
    wrap: (text) => safeStorage.encryptString(text),
    unwrap: (wrapped) => safeStorage.decryptString(Buffer.from(wrapped))
  },
  desktop: {
    pickFolder,
    ask: async (question) => (await dialog.showMessageBox(question)).response,
    openFolder: (path): void => {
      void shell.openPath(path)
    },
    selectFile: (path): void => {
      shell.showItemInFolder(path)
    },
    relaunch
  },
  translate: t,
  offerBackup: BACKUP_OFFER.offer
})
