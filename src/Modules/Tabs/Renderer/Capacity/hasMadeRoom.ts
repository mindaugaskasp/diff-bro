import { tabsFullRefusal } from './tabsFullRefusal'
import type { TabsPorts } from '../Store/TabsPorts'
import type { TabsSelf, WaitingOpen } from '../Store/TabsStore'

// Room for one more tab, or why there is none: the reader has not asked
// for the oldest to close, it can just go, or it holds unsaved work and
// the comparison waits on an answer. True where the open may carry on.
export function hasMadeRoom(
  ...[self, ports, waiting]: [TabsSelf, TabsPorts, Omit<WaitingOpen, 'id'>]
): boolean {
  const oldest = self.tabs.find((tab) => tab.id !== self.activeId)
  if (!ports.settings.shouldCloseOldest() || !oldest) {
    ports.notify(tabsFullRefusal(self.tabs))
    return false
  }
  if (self.isUnsaved(oldest)) {
    Object.assign(self, { pendingEvict: { ...waiting, id: oldest.id } })
    return false
  }
  self.closeMany([oldest.id])
  return true
}
