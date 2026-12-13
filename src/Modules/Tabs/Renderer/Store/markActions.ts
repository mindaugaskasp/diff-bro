import type { TabsPorts } from './TabsPorts'
import type { MarkActions, TabsSelf } from './TabsStore'

export function markActions(ports: TabsPorts): MarkActions & ThisType<TabsSelf> {
  return {
    // What git handed over is the comparison and not the tab: one that
    // lands in a tab already there is as much a throwaway.
    markActiveTransient(isTransient): void {
      if (this.activeTab) this.activeTab.transient = isTransient
    },
    markActiveOpenWith(isOpenWith): void {
      if (this.activeTab) this.activeTab.openWith = isOpenWith
    },
    unlinkActiveEntry(): void {
      if (this.activeTab) this.activeTab.entryId = null
    },
    forgetEntry(entryId): void {
      for (const tab of this.tabs.filter((open) => open.entryId === entryId)) {
        Object.assign(tab, { entryId: null, diffSaved: false })
        if (tab.id === this.activeId) ports.document.markSaved(false)
      }
    }
  }
}
