// What the Snippets module is lent: Electron's dialogs, and the Sharing
// module's sealing under the Vault module's key derivation.
import { dialog } from 'electron'
import { getIdentity, readTrusted } from './share'
import { guardedByIdentity, openSnippets, sealSnippets } from '../Modules/Sharing/index'
import { startSnippets } from '../Modules/Snippets/index'
import { scryptDeriver } from '../Modules/Vault/index'
import { t } from '../App/Main/t'

const filtersOf = (kind) => [{ name: kind.filterName, extensions: [kind.extension] }]
const signer = guardedByIdentity(getIdentity)
const secretOf = (passphrase) => ({ passphrase, deriver: scryptDeriver })

export const snippets = startSnippets({
  desk: {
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
    }
  },
  sealing: {
    isSignerReady: async () => !(await signer()).error,
    seal: async (bundle, passphrase) =>
      sealSnippets(bundle, secretOf(passphrase), await getIdentity()),
    open: async (file, passphrase) => openSnippets(file, secretOf(passphrase), await readTrusted())
  },
  translate: t
})
