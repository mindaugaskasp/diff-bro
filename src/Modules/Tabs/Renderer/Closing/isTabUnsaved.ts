import type { DiffTab } from '../../Domain/Tab/DiffTab'
import { hasContent } from '../../Domain/Tab/hasContent'
import { isBlank } from '../../Domain/Tab/isBlank'
import type { TabDocument } from '../Store/TabsPorts'

const isUnsavedBehind = (tab: DiffTab): boolean =>
  tab.kind === 'snippet' ? tab.dirty === true : !tab.diffSaved && !isBlank(tab)

// Whether closing a tab would lose work. A tab's own copy is renewed
// only when tabs switch, so the one in front is asked of the comparison
// on screen.
export function isTabUnsaved(
  ...[tab, activeId, document]: [DiffTab | null | undefined, string | null, TabDocument]
): boolean {
  if (!tab || tab.sample === true) return false
  if (tab.kind === 'snippet' || tab.id !== activeId) return isUnsavedBehind(tab)
  return !document.isSaved() && hasContent(document.snapshot())
}
