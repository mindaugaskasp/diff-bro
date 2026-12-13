// What the Vault module is lent: Electron's profile folder, keychain, dialogs
// and shell. Both processes start it here: the app, and `diffbro mcp`.
import { app, dialog, safeStorage, shell } from 'electron'
import { startVault } from '../Modules/Vault/index'
import { t } from '../App/Main/t'

let offerBackup = () => {}
/** @param {() => void} offer  set once the Backup module is started, after this */
export function setBackupHook(offer) {
  offerBackup = offer
}

export const vault = startVault({
  profile: () => app.getPath('userData'),
  keychain: {
    isAvailable: () => safeStorage.isEncryptionAvailable(),
    wrap: (text) => safeStorage.encryptString(text),
    unwrap: (wrapped) => safeStorage.decryptString(wrapped)
  },
  desktop: {
    pickFolder: async (title) => {
      const { canceled, filePaths } = await dialog.showOpenDialog({
        title,
        properties: ['openDirectory', 'createDirectory']
      })
      return canceled || !filePaths.length ? null : filePaths[0]
    },
    ask: async (question) => (await dialog.showMessageBox(question)).response,
    openFolder: (path) => {
      shell.openPath(path)
    },
    selectFile: (path) => shell.showItemInFolder(path),
    relaunch: () => {
      app.relaunch()
      app.exit(0)
    }
  },
  translate: t,
  offerBackup: () => offerBackup()
})

export const getVaultKey = () => vault.key()
// For `diffbro mcp`, a second process: it must never mint a key the app has not.
export const readExistingVaultKey = () => vault.existingKey()
