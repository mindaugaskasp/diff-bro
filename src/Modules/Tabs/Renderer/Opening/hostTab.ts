import { createTab } from '../../Domain/Tab/createTab'
import type { DiffTab } from '../../Domain/Tab/DiffTab'
import { isBlank } from '../../Domain/Tab/isBlank'
import { recyclableTab } from '../../Domain/Opening/recyclableTab'
import type { TabSnapshot } from '../../Domain/Tab/TabSnapshot'
import { hasMadeRoom } from '../Capacity/hasMadeRoom'
import type { TabsPorts } from '../Store/TabsPorts'
import type { TabsSelf } from '../Store/TabsStore'
import type { OpenOptions } from '../Store/OpenOptions'

export interface Hosting {
  readonly snapshot: TabSnapshot
  readonly asked: Required<OpenOptions>
  // As it was asked, for a comparison that has to wait.
  readonly options: OpenOptions | undefined
}

// A tab the comparison may take over. A blank one in front first; then,
// for one of git's and only once tabs have run out, the oldest other tab
// of git: those hold copies git has deleted already.
function spareTab(self: TabsSelf, asked: Required<OpenOptions>): DiffTab | null {
  if (asked.reuseBlank && isBlank(self.activeTab)) return self.activeTab
  if (!asked.transient || self.canAdd) return null
  return recyclableTab(self.tabs, self.activeId)
}

// The tab a comparison lands in: one to take over, a new one, or null
// where none can be had yet.
export function hostTab(
  ...[self, ports, { snapshot, asked, options }]: [TabsSelf, TabsPorts, Hosting]
): DiffTab | null {
  const spare = spareTab(self, asked)
  if (spare) return Object.assign(spare, { transient: asked.transient })
  if (!self.canAdd && !hasMadeRoom(self, ports, { snapshot, options })) return null
  const tab = createTab(snapshot, { diffSaved: asked.diffSaved, transient: asked.transient })
  self.tabs.push(tab)
  return tab
}
