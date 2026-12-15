import { clipboardSnippetName } from '../../../Modules/Cli/renderer'
import type { LibraryPort } from '../../../Modules/Comparison/renderer'
import { isSecret, snippetSource } from '../../../Modules/Snippets/renderer'
import { useSnippetStore } from '../Snippets/useSnippetStore'
import { vaultStore } from '../Vault/vaultStoreRef'

// The snippet library and the saved diffs, as the comparison reaches them.
export const comparisonLibrary: LibraryPort = {
  importFromFile: async () => useSnippetStore().importFromFile(),
  sourceOf: async (id) => {
    const snippets = useSnippetStore()
    const entry = snippets.entries.find((kept) => kept.id === id)
    if (!entry) return null
    return isSecret(entry) ? 'secret' : snippetSource({ ...entry, id }, await snippets.load(id))
  },
  keepClipboard: async (text, language) => {
    const snippets = useSnippetStore()
    const id = await snippets.create({ name: clipboardSnippetName(), content: text, language })
    if (id !== null && id !== '') snippets.editingSnippet = { id }
  },
  openSnippet: (id) => {
    useSnippetStore().openFromLauncher(id)
  },
  savedDiff: async (id) => {
    const payload = await vaultStore().load(id)
    return payload && { ...payload }
  }
}
