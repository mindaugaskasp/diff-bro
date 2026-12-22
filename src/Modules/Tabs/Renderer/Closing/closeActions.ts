import { nextActiveId } from '../../Domain/Closing/nextActiveId'
import { nextActiveIdAfterClosing } from '../../Domain/Closing/nextActiveIdAfterClosing'
import { captureTab } from '../Switching/captureTab'
import { emptyLastTab } from './emptyLastTab'
import { settleOn } from './settleOn'
import type { TabsPorts } from '../Store/TabsPorts'
import type { TabsSelf } from '../Store/TabsStore'
import type { CloseActions } from '../Store/CloseActions'

type Closing = Pick<CloseActions, 'close' | 'closeMany'>

// The comparison on screen is captured first only when its tab stays:
// what a closing tab holds is what is being thrown away.
export function closeActions(ports: TabsPorts): Closing & ThisType<TabsSelf> {
  return {
    close(id): void {
      const target = this.tabs.find((tab) => tab.id === id)
      if (!target) return
      if (this.tabs.length === 1) {
        emptyLastTab(this, ports, target)
        return
      }
      const goingTo = nextActiveId(this.tabs, id, this.activeId)
      if (this.activeId !== id) captureTab(this, ports)
      this.tabs = this.tabs.filter((tab) => tab.id !== id)
      settleOn(this, ports, goingTo)
    },
    closeMany(ids): void {
      const closing = new Set(ids)
      const staying = this.tabs.filter((tab) => !closing.has(tab.id))
      const last = this.activeTab ?? this.tabs.at(-1)
      if (staying.length === 0) {
        if (last) emptyLastTab(this, ports, last)
        return
      }
      const goingTo = nextActiveIdAfterClosing(this.tabs, [...closing], this.activeId)
      if (!closing.has(this.activeId ?? '')) captureTab(this, ports)
      this.tabs = staying
      settleOn(this, ports, goingTo)
    }
  }
}
