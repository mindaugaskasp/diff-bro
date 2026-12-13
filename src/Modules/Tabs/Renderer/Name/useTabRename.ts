import { type Ref, nextTick, ref } from 'vue'
import type { DiffTab } from '../../Domain/Tab/DiffTab'
import { tabLabel } from '../../Domain/Name/tabLabel'
import type { TabsStore } from '../Store/TabsStore'

// A double click names a tab. The draft is held here and not in the tab,
// so that leaving it with Escape leaves the name as it was.
export function useTabRename(
  store: TabsStore,
  nameInput: Readonly<Ref<readonly HTMLInputElement[] | null>>
): {
  renamingId: Ref<string | null>
  draft: Ref<string>
  start: (tab: DiffTab) => void
  commit: () => void
} {
  const renamingId = ref<string | null>(null)
  const draft = ref('')
  return {
    renamingId,
    draft,
    start: (tab): void => {
      renamingId.value = tab.id
      draft.value = tabLabel(tab)
      void nextTick(() => nameInput.value?.[0]?.select())
    },
    commit: (): void => {
      if (renamingId.value !== null) store.rename(renamingId.value, draft.value)
      renamingId.value = null
    }
  }
}
