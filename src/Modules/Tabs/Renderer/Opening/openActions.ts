import { blankSnapshot } from '../../Domain/Tab/blankSnapshot'
import { OPEN_DEFAULTS } from '../../Domain/Opening/openDefaults'
import { tabNameFor } from '../../Domain/Name/tabNameFor'
import { tabTitle } from '../../Domain/Name/tabTitle'
import type { TabSnapshot } from '../../Domain/Tab/TabSnapshot'
import { captureTab } from '../Switching/captureTab'
import { hostTab } from './hostTab'
import { showTab } from '../Switching/showTab'
import type { TabsPorts } from '../Store/TabsPorts'
import type { TabsSelf } from '../Store/TabsStore'
import type { OpenActions } from '../Store/OpenActions'

// A comparison that says nothing of the panes keeps the ones in use. Not
// the structure view: that belongs to the comparison and is left for
// restoring to take from the files.
function withCurrentView(snapshot: TabSnapshot, live: TabSnapshot): TabSnapshot {
  return {
    ...snapshot,
    renderSideBySide: snapshot.renderSideBySide ?? live.renderSideBySide,
    ignoreTrimWhitespace: snapshot.ignoreTrimWhitespace ?? live.ignoreTrimWhitespace
  }
}

export function openActions(ports: TabsPorts): Pick<OpenActions, 'open'> & ThisType<TabsSelf> {
  return {
    open(snapshot, options): string | null {
      const asked = { ...OPEN_DEFAULTS, ...options }
      const existing = this.tabs.find(
        (tab) => asked.entryId !== null && tab.entryId === asked.entryId
      )
      if (existing) {
        this.activate(existing.id)
        return existing.id
      }
      // Before anything is asked of the tab in front: its own copy goes
      // stale as work is done, and a stale one reads as blank.
      captureTab(this, ports)
      const full = withCurrentView(snapshot ?? blankSnapshot(), ports.document.snapshot())
      const tab = hostTab(this, ports, { snapshot: full, asked, options })
      if (!tab) return null
      Object.assign(tab, {
        entryId: asked.entryId,
        snapshot: full,
        diffSaved: asked.diffSaved,
        title: tabTitle(full)
      })
      Object.assign(tab, { customTitle: tabNameFor(tab, asked.name) })
      showTab(this, ports, tab)
      return tab.id
    }
  }
}
