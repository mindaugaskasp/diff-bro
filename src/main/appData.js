// The storage folder and the stores main itself reads, under the names the
// rest of the legacy main process calls them by.
import { setBackupHook, vault } from './vault'

export { setBackupHook }
export const getDataDir = () => vault.folder()
export const dataFile = (name) => vault.fileAt(name)
export const readSettings = () => vault.settings()
export const readSnippetStore = () => vault.storeText('snippets')
export const readVaultStore = () => vault.storeText('vault')
