import { entriesOf, isSecretEntry, parsedStore } from '../../../Modules/Vault/index'
import { fieldOf } from '../Legacy/fieldOf'
import { VAULT } from './vault'

// Whether the library keeps this snippet secret, read from its store on disk.
export function isSecretSnippet(snippetId: unknown): boolean {
  return entriesOf(parsedStore(VAULT.storeText('snippets'))).some(
    (entry) => fieldOf(entry, 'id') === snippetId && isSecretEntry(entry)
  )
}
