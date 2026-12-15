import { watch } from 'vue'
import type { TabsStore } from '../Store/TabsStore'

// A switch of tab builds the editor again, so the place is put back once
// the comparison has been laid out.
export function useTabScroll(
  store: TabsStore
): (pane: { setScrollTop: (top: number) => void }) => void {
  const waiting = { top: 0 }
  watch(
    () => store.activeId,
    () => {
      waiting.top = store.activeTab?.scrollTop ?? 0
    },
    { immediate: true }
  )
  return (pane) => {
    if (waiting.top === 0) return
    pane.setScrollTop(waiting.top)
    waiting.top = 0
  }
}
