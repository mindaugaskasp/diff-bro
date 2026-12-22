import { tabNameFor } from '../../Domain/Name/tabNameFor'
import { tabTitle } from '../../Domain/Name/tabTitle'
import type { TabsPorts } from '../Store/TabsPorts'
import type { TabsSelf } from '../Store/TabsStore'
import type { SwitchActions } from '../Store/SwitchActions'

type Naming = Pick<SwitchActions, 'rename' | 'syncActiveTitle'>

// A typed name is shown over the one a tab makes itself, which goes on
// following the comparison underneath.
export function nameActions(ports: TabsPorts): Naming & ThisType<TabsSelf> {
  return {
    rename(id, name): void {
      const tab = this.tabs.find((open) => open.id === id)
      if (!tab) return
      const typed = tabNameFor(tab, name)
      tab.customTitle = typed
      if (typeof tab.entryId === 'string' && typed !== '') ports.renameEntry(tab.entryId, typed)
    },
    syncActiveTitle(): void {
      const tab = this.activeTab
      if (tab && tab.kind !== 'snippet') tab.title = tabTitle(ports.document.snapshot())
    }
  }
}
