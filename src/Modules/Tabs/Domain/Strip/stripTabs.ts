import type { DiffTab } from '../Tab/DiffTab'
import { isBlank } from '../Tab/isBlank'

interface LiveDocument {
  readonly activeId: string | null
  readonly hasContent: boolean
}

function isDrawn(tab: DiffTab, live: LiveDocument | undefined): boolean {
  if (tab.untitled === true) return true
  // The tab shown is asked of the live document: its own copy is stale.
  if (live?.activeId === tab.id) return tab.kind === 'snippet' || live.hasContent
  return !isBlank(tab)
}

// The tabs the strip draws. A blank comparison is the start surface and
// no tab of work, unless it was asked for.
export function stripTabs(
  tabs: readonly DiffTab[] | null | undefined,
  live?: LiveDocument
): DiffTab[] {
  return (tabs ?? []).filter((tab) => isDrawn(tab, live))
}
