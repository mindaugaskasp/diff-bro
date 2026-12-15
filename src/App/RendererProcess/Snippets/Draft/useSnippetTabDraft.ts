import { reactive, watch } from 'vue'
import { useSnippetDraft } from './useSnippetDraft'
import { useTabsStore } from '../../Tabs/useTabsStore'

type Tab = NonNullable<ReturnType<typeof useTabsStore>['activeTab']>
type Draft = ReturnType<typeof useSnippetDraft>
type Initial = NonNullable<NonNullable<Tab['snippet']>['initial']>
type TabEditing = Omit<Initial, 'id'> & { id: string | null }

// What the tab was opened on; a first save writes the new id into it.
function tabEditingOf(tab: Tab): TabEditing {
  return reactive({ ...tab.snippet?.initial, id: tab.snippet?.id ?? null })
}

function showOnTab(...[tab, draft]: [Tab, Draft]): void {
  const tabs = useTabsStore()
  watch(
    draft.name,
    (name) => {
      tabs.setSnippetMeta(tab.id, { title: name.trim() })
    },
    { immediate: true }
  )
  watch(
    draft.isDirty,
    (isDirty) => {
      tabs.setSnippetMeta(tab.id, { dirty: isDirty })
    },
    { immediate: true }
  )
}

// A snippet tab's draft, its name and unsaved state shown on the tab. Saved,
// it reads as an existing snippet opened fresh: not editing, and masked.
export function useSnippetTabDraft(...[tab, onSaved]: [Tab, () => void]): {
  editing: TabEditing
  draft: Draft
} {
  const tabs = useTabsStore()
  const editing = tabEditingOf(tab)
  const draft = useSnippetDraft({
    editing,
    onClose: (): void => {
      tabs.setSnippetMeta(tab.id, { dirty: false })
      tabs.requestClose(tab.id)
    },
    onSaved: (id): void => {
      tabs.setSnippetMeta(tab.id, { snippetId: id })
      draft.editMode.value = false
      draft.revealed.value = false
      onSaved()
    }
  })
  showOnTab(tab, draft)
  return { editing, draft }
}
