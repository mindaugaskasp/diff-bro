import { isUnreadableLibrary } from '../../../Modules/QuickLook/renderer'
import type { SnippetDesk } from '../../../Modules/Snippets/renderer'
import { snippetBinding, snippetBindingV2 } from '../../../Modules/Vault/renderer'
import { useUiStore } from '../Window/useUiStore'
import { detectSnippetLanguage } from './detectSnippetLanguage'
import { refusalText } from '../Sharing/refusalText'
import { storedText } from '../Persistence/storedText'
import { vaultStore } from '../Vault/vaultStoreRef'

// The legacy UI store, by what the library reaches. Its own type is inferred
// from JavaScript, so it is named here as it is called.
interface Rows {
  sidebarTags: string[]
  markNewRow(id: string, panel: string): void
  showSidebarNotice(text: string): void
}

const rows = (): Rows => useUiStore()

// Saved diffs and snippets share one tag registry.
const savedDiffs: SnippetDesk['savedDiffs'] = {
  countTagged: (tag) => vaultStore().entries.filter((diff) => diff.tags.includes(tag)).length,
  removeTagged: (tag): void => {
    const vault = vaultStore()
    for (const diff of vault.entries.filter((kept) => kept.tags.includes(tag)))
      vault.remove(diff.id)
  },
  dropTag: (tag): void => {
    const vault = vaultStore()
    for (const diff of vault.entries) diff.tags = diff.tags.filter((kept) => kept !== tag)
    vault.persist()
  }
}

export const snippetDesk: SnippetDesk = {
  detect: (content) => detectSnippetLanguage(content),
  bindingOf: ({ id, salt, createdAt, isSecret }) =>
    isSecret === undefined
      ? snippetBinding(id, salt, createdAt)
      : snippetBindingV2({ id, salt, createdAt, isSecret }),
  pickTextFile: () => window.api.openFile('snippets'),
  trustedKeys: async () => {
    const trusted = await window.api.trustedKeys({})
    return trusted.ok ? trusted.value : []
  },
  refusalText: (code) => refusalText(code, 'shareErrors.importFailed'),
  markNewRow: (id): void => {
    rows().markNewRow(id, 'snippets')
  },
  forgetSidebarTag: (tag): void => {
    rows().sidebarTags = rows().sidebarTags.filter((kept) => kept !== tag)
  },
  savedDiffs,
  isLibraryUnreadable: () => isUnreadableLibrary(storedText('snippets')),
  notify: (text): void => {
    rows().showSidebarNotice(text)
  }
}
