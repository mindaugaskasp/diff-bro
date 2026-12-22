import { tabsFullRefusal } from './tabsFullRefusal'
import type { TabsPorts } from '../Store/TabsPorts'
import type { TabsSelf } from '../Store/TabsStore'
import type { CloseActions } from '../Store/CloseActions'

type Room = Pick<CloseActions, 'confirmEvict' | 'cancelEvict'>

// The answer to "close the oldest tab, with its unsaved work?". The
// comparison that waited opens the way any other does.
export function roomActions(ports: TabsPorts): Room & ThisType<TabsSelf> {
  return {
    confirmEvict(): void {
      const waiting = this.pendingEvict
      this.pendingEvict = null
      if (!waiting) return
      this.closeMany([waiting.id])
      this.open(waiting.snapshot, waiting.options)
    },
    cancelEvict(): void {
      this.pendingEvict = null
      ports.notify(tabsFullRefusal(this.tabs))
    }
  }
}
