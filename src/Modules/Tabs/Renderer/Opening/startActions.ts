import { blankSnapshot } from '../../Domain/Tab/blankSnapshot'
import { isBlank } from '../../Domain/Tab/isBlank'
import { captureTab } from '../Switching/captureTab'
import type { TabsPorts } from '../Store/TabsPorts'
import type { TabsSelf } from '../Store/TabsStore'
import type { OpenActions } from '../Store/OpenActions'

// The blank comparison there is already, put in front; null for none.
function revisitedBlank(self: TabsSelf, isTransient: boolean): string | null {
  const blank = self.tabs.find((tab) => isBlank(tab))
  if (!blank) return null
  self.activate(blank.id)
  Object.assign(blank, { transient: isTransient })
  return blank.id
}

type Starting = Pick<OpenActions, 'newTab' | 'newUntitledTab' | 'showStart'>

// The start surface is a blank comparison. The strip hides blank ones,
// so one is returned to rather than piled up unseen.
export function startActions(ports: TabsPorts): Starting & ThisType<TabsSelf> {
  return {
    newTab(asked = {}): string | null {
      const isTransient = asked.transient ?? false
      // The tab in front is stale until it is captured, and stale reads
      // as blank.
      captureTab(this, ports)
      const id =
        revisitedBlank(this, isTransient) ??
        this.open(blankSnapshot(ports.document.snapshot()), { transient: isTransient })
      if (id !== null && asked.paste === true) ports.document.showPasteInputs()
      return id
    },
    newUntitledTab(): string | null {
      const id = this.open(blankSnapshot(ports.document.snapshot()), { reuseBlank: false })
      this.tabs = this.tabs.map((tab) => (tab.id === id ? { ...tab, untitled: true } : tab))
      return id
    },
    showStart(): void {
      this.newTab()
    }
  }
}
