import { createSnippetTab } from '../Domain/Tab/createSnippetTab'
import type { DiffTab } from '../Domain/Tab/DiffTab'
import { isBlank } from '../Domain/Tab/isBlank'
import { tabForSnippet } from '../Domain/Opening/tabForSnippet'
import { captureTab } from './captureTab'
import { showTab } from './showTab'
import { tabsFullRefusal } from './tabsFullRefusal'
import type { TabsPorts } from './TabsPorts'
import type { OpenActions, SnippetMeta, TabsSelf } from './TabsStore'

type SnippetTabs = Pick<OpenActions, 'openSnippet' | 'setSnippetMeta'>

function applyMeta(tab: DiffTab, meta: SnippetMeta): void {
  if (meta.title !== undefined) Object.assign(tab, { title: meta.title })
  if (meta.dirty !== undefined) Object.assign(tab, { dirty: meta.dirty })
  if (meta.snippetId !== undefined && meta.snippetId !== '') {
    Object.assign(tab, { snippet: { ...tab.snippet, id: meta.snippetId } })
  }
}

// The tab the snippet takes: the blank one in front, or one added.
function hasPlaced(self: TabsSelf, tab: DiffTab): boolean {
  const blank = isBlank(self.activeTab) ? self.activeTab : null
  if (!blank && !self.canAdd) return false
  if (blank) self.tabs.splice(self.tabs.indexOf(blank), 1, tab)
  else self.tabs.push(tab)
  return true
}

export function snippetTabActions(ports: TabsPorts): SnippetTabs & ThisType<TabsSelf> {
  return {
    openSnippet(editing, name): string | null {
      const existing = tabForSnippet(this.tabs, editing.id)
      if (existing) {
        this.activate(existing.id)
        return existing.id
      }
      // A comparison begun on the start surface reads as blank until it
      // is captured.
      captureTab(this, ports)
      const tab = createSnippetTab({ snippetId: editing.id, title: name, initial: editing })
      if (!hasPlaced(this, tab)) {
        ports.notify(tabsFullRefusal(this.tabs))
        return null
      }
      showTab(this, ports, tab)
      return tab.id
    },
    setSnippetMeta(id, meta): void {
      const tab = this.tabs.find((open) => open.id === id)
      if (tab?.kind === 'snippet') applyMeta(tab, meta)
    }
  }
}
