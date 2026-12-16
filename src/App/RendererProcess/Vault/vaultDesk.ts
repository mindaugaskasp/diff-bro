import { isUnreadableLibrary } from '../../../Modules/QuickLook/renderer'
import type { VaultDesk } from '../../../Modules/Vault/renderer'
import { storedText } from '../Persistence/storedText'
import { useSnippetStore } from '../Snippets/useSnippetStore'
import { useTabsStore } from '../Tabs/useTabsStore'
import { useUiStore } from '../Window/useUiStore'

// The legacy stores, by what a saved diff reaches. Their own types are
// inferred from JavaScript, so each is named here as it is called.
interface Snippets {
  registerTags(tags: readonly unknown[], colors?: object): string[]
}

interface NewRows {
  markNewRow(id: string, panel: string): void
  showSidebarNotice(text: string): void
}

const snippets = (): Snippets => useSnippetStore()
const newRows = (): NewRows => useUiStore()

// Diffs and snippets share one tag registry, so colours agree between them.
export const vaultDesk: VaultDesk = {
  registerTags: (tags, colors) =>
    colors ? snippets().registerTags(tags, colors) : snippets().registerTags(tags),
  forgetEntry: (id): void => {
    useTabsStore().forgetEntry(id)
  },
  markNewRow: (id): void => {
    newRows().markNewRow(id, 'diffs')
  },
  isVaultUnreadable: () => isUnreadableLibrary(storedText('vault')),
  notify: (text): void => {
    newRows().showSidebarNotice(text)
  }
}
