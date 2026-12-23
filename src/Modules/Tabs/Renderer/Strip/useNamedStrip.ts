import { type ComputedRef, computed } from 'vue'
import { numberedTabs } from '../../Domain/Name/numberedTabs'
import { hasContent } from '../../Domain/Tab/hasContent'
import { stripTabs } from '../../Domain/Strip/stripTabs'
import type { TabsStore } from '../Store/TabsStore'

// The tabs that are drawn, each with the name it is drawn under.
export function useNamedStrip(store: TabsStore): ComputedRef<ReturnType<typeof numberedTabs>> {
  return computed(() =>
    numberedTabs(
      stripTabs(store.tabs, {
        activeId: store.activeId,
        hasContent: hasContent(store.liveDocument.snapshot)
      })
    )
  )
}
