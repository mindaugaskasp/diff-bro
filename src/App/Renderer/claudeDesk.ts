import type { Desk } from '../../Modules/Claude/renderer'
import { useSnippetStore } from '../../renderer/src/stores/snippetStore.js'
import { useTabsStore } from '../../renderer/src/stores/tabsStore.js'
import { useVaultStore } from '../../renderer/src/stores/vaultStore.js'
import { blankSnapshot } from '../../renderer/src/utils/tabs.js'

type Sides = Parameters<Desk['openComparison']>[0]

// The legacy stores, by the methods a proposal reaches. Their own types are
// inferred from JavaScript, so each is named here as it is called.
interface Snippets {
  ['add'](snippet: object): Promise<unknown>
  remove(id: string): void
}

interface Vault {
  ['save'](name: string, ttlHours: null, payload: object): Promise<unknown>
  remove(id: string): void
}

interface Tabs {
  openSnippet(draft: object, title: string): unknown
  open(snapshot: object, named: object): unknown
}

const snippets = (): Snippets => useSnippetStore()
const vault = (): Vault => useVaultStore()
const tabs = (): Tabs => useTabsStore()

const idOf = (found: unknown): string | null =>
  typeof found === 'string' && found !== '' ? found : null

// A proposed comparison is two pasted sides, the left one under the proposal's name.
const snapshotOf = ({ left, right, leftName }: Sides): object => ({
  ...blankSnapshot(),
  mode: 'paste',
  pasteLeft: left,
  pasteRight: right,
  pasteLeftName: leftName
})

// Accept goes through the ordinary stores, so a proposal lands exactly as if
// the user had made it.
export const claudeDesk: Desk = {
  keepSnippet: async (snippet) => idOf(await snippets().add(snippet)),
  keepComparison: async (name, sides) => idOf(await vault().save(name, null, snapshotOf(sides))),
  forgetSnippet: (savedId): void => {
    snippets().remove(savedId)
  },
  forgetComparison: (savedId): void => {
    vault().remove(savedId)
  },
  openSnippetDraft: ({ name, content, language, tags }, title) => {
    const draft = { id: null, initialName: name, initialContent: content }
    return idOf(
      tabs().openSnippet({ ...draft, initialLanguage: language, initialTags: tags }, title)
    )
  },
  openComparison: (sides, title) => idOf(tabs().open(snapshotOf(sides), { name: title }))
}
