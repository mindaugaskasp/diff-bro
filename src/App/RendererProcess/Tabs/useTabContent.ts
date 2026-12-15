import { type Ref, onBeforeUnmount } from 'vue'
import { tabContents } from '../../../Modules/Tabs/renderer'
import { saveTabAsFile } from '../Clipboard/saveTabAsFile'
import { useTabsStore } from './useTabsStore'

interface ShownDraft {
  readonly name: Readonly<Ref<string>>
  readonly content: Ref<string>
  readonly language: Readonly<Ref<string>>
  readonly secret: Readonly<Ref<boolean>>
}

type Tab = NonNullable<ReturnType<typeof useTabsStore>['activeTab']>

// Registers a mounted snippet document for as long as it lives. The
// snippet's id goes with it only while the tab matches what is saved, so a
// side made from it stays live.
export function useTabContent(
  ...[tab, draft, editing]: [Tab, ShownDraft, { readonly id: string | null }]
): { saveAsFile: () => Promise<unknown> } {
  const tabs = useTabsStore()
  tabContents.register(
    tab.id,
    () => ({
      name: draft.name.value.trim() || tab.title || '',
      content: draft.content.value,
      language: draft.language.value,
      isSecret: draft.secret.value,
      snippetId: editing.id && !tabs.isUnsaved(tab) ? editing.id : null
    }),
    (text) => {
      Object.assign(draft.content, { value: text })
    }
  )
  onBeforeUnmount(() => {
    tabContents.unregister(tab.id)
  })
  return { saveAsFile: async () => saveTabAsFile(tab.id) }
}
