import { tabsClosedBy } from '../../Domain/Closing/tabsClosedBy'
import type { TabsSelf } from '../Store/TabsStore'
import type { CloseActions } from '../Store/CloseActions'

type Requests = Omit<CloseActions, 'close' | 'closeMany' | 'confirmEvict' | 'cancelEvict'>

// Every way of closing comes through the one question: the menu, the ×
// and the middle click.
export function closeRequests(): Requests & ThisType<TabsSelf> {
  return {
    requestClose(id): void {
      this.requestCloseMany([id])
    },
    requestActiveClose(): void {
      if (this.activeId !== null) this.requestCloseMany([this.activeId])
    },
    requestCloseMany(ids): void {
      const open = this.tabs.filter((tab) => ids.includes(tab.id))
      if (open.length === 0) return
      const closing = open.map((tab) => tab.id)
      if (open.some((tab) => this.isUnsaved(tab))) this.pendingClose = closing
      else this.closeMany(closing)
    },
    requestMenuAction(anchorId, action): void {
      this.requestCloseMany(tabsClosedBy(this.tabs, anchorId, action).map((tab) => tab.id))
    },
    confirmClose(): void {
      const ids = this.pendingClose
      this.pendingClose = null
      if (ids) this.closeMany(ids)
    },
    cancelClose(): void {
      this.pendingClose = null
    }
  }
}
