import type { Desk } from '../../Modules/Claude/renderer'
import { useSnippetStore } from './useSnippetStore'
import { useTabsStore } from '../../renderer/src/stores/tabsStore.js'
import { blankSnapshot } from '../../renderer/src/utils/tabs.js'
import { useVaultStore } from './useVaultStore'

type Sides = Parameters<Desk['openComparison']>[0]

// The legacy stores, by the methods a proposal reaches. Their own types are
// inferred from JavaScript, so each is named here as it is called.
interface Vault {
  ['save'](name: string, ttlHours: null, payload: object): Promise<unknown>
  remove(id: string): void
}

interface Tabs {
  openSnippet(draft: object, title: string): unknown
  open(snapshot: object, named: object): unknown
}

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
  keepSnippet: async (snippet) => idOf(await useSnippetStore().create(snippet)),
  keepComparison: async (name, sides) => idOf(await vault().save(name, null, snapshotOf(sides))),
  forgetSnippet: (savedId): void => {
    useSnippetStore().remove(savedId)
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
