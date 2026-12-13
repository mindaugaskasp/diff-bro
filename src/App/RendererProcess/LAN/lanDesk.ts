import type { LanDesk } from '../../../Modules/LAN/renderer'
import { useDiffStore } from '../Comparison/useDiffStore'
import { useTabsStore } from '../Tabs/useTabsStore'
import { blankSnapshot } from '../../../Modules/Tabs/renderer'

// The comparison's store, by what a received item reaches.
interface Notices {
  showNotice(text: string): void
}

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
      useTabsStore().openSnippet({ ...draft, initialLanguage: language, initialTags: tags }, title)
    )
  },
  openComparison: ({ snapshot, title, suggestedTags }) => {
    const store = useTabsStore()
    const id = idOf(store.open({ ...blankSnapshot(), ...snapshot }, { name: title }))
    const tab = store.tabs.find((opened) => opened.id === id)
    if (tab) Object.assign(tab, { suggestedTags })
    return id
  }
}
