import type { DiffTab } from '../Domain/Tab/DiffTab'
import type { TabsPorts } from './TabsPorts'
import type { TabsSelf } from './TabsStore'

// Puts a tab in front. Restoring says "already in the vault"; a tab
// carries its own answer, which for a scratch comparison is no.
export function showTab(...[self, ports, tab]: [TabsSelf, TabsPorts, DiffTab]): void {
  Object.assign(self, { activeId: tab.id })
  ports.document.restore(tab.snapshot)
  ports.document.markSaved(tab.diffSaved)
}
