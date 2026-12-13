import { tabTitle } from '../../Domain/Name/tabTitle'
import type { TabsPorts } from '../Store/TabsPorts'
import type { TabsSelf } from '../Store/TabsStore'

// Folds the comparison on screen back into its tab, before anything
// looks away from it: no edit is left only in the editor.
export function captureTab(self: TabsSelf, ports: TabsPorts): void {
  const tab = self.activeTab
  if (!tab) return
  const snapshot = ports.document.snapshot()
  if (tab.kind === 'snippet') {
    Object.assign(tab, { snapshot })
    return
  }
  Object.assign(tab, {
    snapshot,
    scrollTop: ports.scrollTop(),
    diffSaved: ports.document.isSaved(),
    title: tabTitle(snapshot)
  })
}
