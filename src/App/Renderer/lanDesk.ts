import type { LanDesk } from '../../Modules/LAN/renderer'
import { useDiffStore } from '../../renderer/src/stores/diffStore.js'
import { useTabsStore } from '../../renderer/src/stores/tabsStore.js'
import { blankSnapshot } from '../../renderer/src/utils/tabs.js'

// The legacy stores, by what a received item reaches. Their own types are
// inferred from JavaScript, so each is named here as it is called.
interface Tabs {
  readonly tabs: readonly { readonly id: unknown }[]
  openSnippet(draft: object, title: string): unknown
  open(snapshot: object, named: object): unknown
}

interface Notices {
  showNotice(text: string): void
}

const tabs = (): Tabs => useTabsStore()
const notices = (): Notices => useDiffStore()

const idOf = (found: unknown): string | null =>
  typeof found === 'string' && found !== '' ? found : null

// What was received opens through the ordinary tabs, unsaved: a snippet as a
// draft, a comparison as it was sent with its sender as a suggested tag.
export const lanDesk: LanDesk = {
  showNotice: (text): void => {
    notices().showNotice(text)
  },
  openSnippetDraft: ({ name, content, language, tags }, title) => {
    const draft = { id: null, initialName: name, initialContent: content }
    return idOf(
      tabs().openSnippet({ ...draft, initialLanguage: language, initialTags: tags }, title)
    )
  },
  openComparison: ({ snapshot, title, suggestedTags }) => {
    const store = tabs()
    const id = idOf(store.open({ ...blankSnapshot(), ...snapshot }, { name: title }))
    const tab = store.tabs.find((opened) => opened.id === id)
    if (tab) Object.assign(tab, { suggestedTags })
    return id
  }
}
