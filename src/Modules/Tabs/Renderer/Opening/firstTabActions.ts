import { createTab } from '../../Domain/Tab/createTab'
import type { TabsPorts } from '../Store/TabsPorts'
import type { TabsSelf } from '../Store/TabsStore'
import type { SwitchActions } from '../Store/SwitchActions'

// The window opens on what the comparison holds already, so that is the
// first tab, and no blank one is put in front of it.
export function firstTabActions(
  ports: TabsPorts
): Pick<SwitchActions, 'init'> & ThisType<TabsSelf> {
  return {
    init(): void {
      if (this.tabs.length > 0) return
      // Listened for and not called: a cleared comparison has to drop
      // its tab's saved diff on every path, and the comparison cannot
      // call back into this store.
      ports.document.onCleared(() => {
        this.unlinkActiveEntry()
      })
      ports.document.onLoading(() => {
        if (this.activeTab?.kind === 'snippet') this.showStart()
      })
      const tab = createTab(ports.document.snapshot(), { diffSaved: ports.document.isSaved() })
      this.tabs = [tab]
      this.activeId = tab.id
    }
  }
}
