import { type ComputedRef, computed, watch } from 'vue'
import { isSnippetTab } from '../../../Modules/Tabs/renderer'
import { useSnippetStore } from '../Snippets/useSnippetStore'
import { useTabsStore } from './useTabsStore'

type Tab = NonNullable<ReturnType<typeof useTabsStore>['activeTab']>

// Openers still ask through the snippet store's editingSnippet; this turns
// the ask into a tab.
export function useSnippetTabs(): {
  activeSnippetTab: ComputedRef<Tab | null>
  snippetTabs: ComputedRef<Tab[]>
} {
  const snippets = useSnippetStore()
  const tabs = useTabsStore()
  watch(
    () => snippets.editingSnippet,
    (editing) => {
      if (!editing) return
      const name = snippets.entries.find((entry) => entry.id === editing.id)?.name ?? ''
      tabs.openSnippet({ ...editing }, name)
      snippets.editingSnippet = null
    },
    { immediate: true }
  )
  return {
    activeSnippetTab: computed(() => (isSnippetTab(tabs.activeTab) ? tabs.activeTab : null)),
    // Mounted per open tab: switching away keeps the draft, closing ends it.
    snippetTabs: computed(() => tabs.tabs.filter(isSnippetTab))
  }
}
