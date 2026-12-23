import type { DiffTab } from '../Tab/DiffTab'
import { shortTabLabel } from './shortTabLabel'
import { tabLabel } from './tabLabel'
import { UNTITLED } from './untitled'

interface NamedTab {
  readonly tab: DiffTab
  readonly label: string
  readonly shortLabel: string
}

// Tabs with no name yet are told apart by their place: Untitled, Untitled 2.
export function numberedTabs(tabs: readonly DiffTab[]): NamedTab[] {
  let unnamedCount = 0
  return tabs.map((tab) => {
    const label = tabLabel(tab)
    if (label !== UNTITLED) return { tab, label, shortLabel: shortTabLabel(tab) }
    unnamedCount += 1
    const numbered = unnamedCount === 1 ? UNTITLED : `${UNTITLED} ${String(unnamedCount)}`
    return { tab, label: numbered, shortLabel: numbered }
  })
}
