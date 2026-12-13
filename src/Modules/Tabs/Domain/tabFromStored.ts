import { createSnippetTab } from './createSnippetTab'
import { createTab } from './createTab'
import type { DiffTab } from './DiffTab'
import type { StoredTab } from './StoredTab'
import { tabNameFor } from './tabNameFor'

// A stored tab as a live one.
export function tabFromStored(stored: StoredTab): DiffTab {
  if ('kind' in stored) return createSnippetTab({ snippetId: stored.snippetId })
  const tab = createTab(stored.snapshot, { diffSaved: stored.diffSaved })
  const named = { ...tab, entryId: stored.entryId }
  return { ...named, customTitle: tabNameFor(named, stored.customTitle) }
}
