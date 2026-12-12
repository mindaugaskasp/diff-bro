import type { VaultDesk } from '../../Modules/Vault/renderer'
import { useSnippetStore } from '../../renderer/src/stores/snippetStore.js'
import { useTabsStore } from '../../renderer/src/stores/tabsStore.js'
import { useUiStore } from '../../renderer/src/stores/uiStore.js'

// The legacy stores, by what a saved diff reaches. Their own types are
// inferred from JavaScript, so each is named here as it is called.
interface Snippets {
  registerTags(tags: readonly unknown[], colors?: object): string[]
}

interface Tabs {
  forgetEntry(id: string): void
}

interface NewRows {
  markNewRow(id: string, panel: string): void
}

const snippets = (): Snippets => useSnippetStore()
const tabs = (): Tabs => useTabsStore()
const newRows = (): NewRows => useUiStore()

// Diffs and snippets share one tag registry, so colours agree between them.
export const vaultDesk: VaultDesk = {
  registerTags: (tags, colors) =>
    colors ? snippets().registerTags(tags, colors) : snippets().registerTags(tags),
  forgetEntry: (id): void => {
    tabs().forgetEntry(id)
  },
  markNewRow: (id): void => {
    newRows().markNewRow(id, 'diffs')
  }
}
