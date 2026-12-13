import { guardedByIdentity, openSnippets, sealSnippets } from '../../../Modules/Sharing/index'
import { startSnippets } from '../../../Modules/Snippets/index'
import { scryptDeriver } from '../../../Modules/Vault/index'
import { fieldOf } from '../Legacy/fieldOf'
import { FILE_KIND_DIALOGS } from '../Sharing/fileKindDialogs'
import { SHARING_LENT } from '../Sharing/sharingLent'
import { t } from '../Locale/t'

const signer = guardedByIdentity(SHARING_LENT.getIdentity)

const secretOf = (
  passphrase: string
): { readonly passphrase: string; readonly deriver: typeof scryptDeriver } => ({
  passphrase,
  deriver: scryptDeriver
})

// The snippet library's files: Electron's dialogs, and the Sharing module's
// sealing under the Vault module's key derivation.
export const SNIPPETS = startSnippets({
  desk: FILE_KIND_DIALOGS,
  sealing: {
    isSignerReady: async () => fieldOf(await signer(), 'error') === undefined,
    seal: async (bundle, passphrase) =>
      sealSnippets(bundle, secretOf(passphrase), await SHARING_LENT.getIdentity()),
    open: async (file, passphrase) =>
      openSnippets(file, secretOf(passphrase), await SHARING_LENT.readTrusted())
  },
  translate: t
})
