import { blankSnapshot } from '../../Domain/Tab/blankSnapshot'
import { createTab } from '../../Domain/Tab/createTab'
import type { DiffTab } from '../../Domain/Tab/DiffTab'
import { tabTitle } from '../../Domain/Name/tabTitle'
import { showTab } from '../Switching/showTab'
import type { TabsPorts } from '../Store/TabsPorts'
import type { TabsSelf } from '../Store/TabsStore'

// Closing the last tab leaves an empty comparison, not an empty window.
// A snippet has no comparison to empty: the start surface takes its
// place. The typed name goes with the comparison it named.
export function emptyLastTab(...[self, ports, target]: [TabsSelf, TabsPorts, DiffTab]): void {
  const fresh = blankSnapshot(ports.document.snapshot())
  const last =
    target.kind === 'snippet'
      ? createTab(fresh)
      : Object.assign(target, {
          entryId: null,
          sample: false,
          untitled: false,
          snapshot: fresh,
          diffSaved: false,
          title: tabTitle(fresh),
          customTitle: ''
        })
  Object.assign(self, { tabs: [last] })
  showTab(self, ports, last)
}
