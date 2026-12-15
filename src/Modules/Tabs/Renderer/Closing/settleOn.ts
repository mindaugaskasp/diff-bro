import { showTab } from '../Switching/showTab'
import type { TabsPorts } from '../Store/TabsPorts'
import type { TabsSelf } from '../Store/TabsStore'

// After tabs have closed: the one left in front is shown, unless it is
// in front already.
export function settleOn(...[self, ports, goingTo]: [TabsSelf, TabsPorts, string | null]): void {
  const next = self.tabs.find((tab) => tab.id === goingTo)
  if (next && next.id !== self.activeId) showTab(self, ports, next)
  else Object.assign(self, { activeId: next?.id ?? null })
}
