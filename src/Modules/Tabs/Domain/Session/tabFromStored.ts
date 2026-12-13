import { createSnippetTab } from '../Tab/createSnippetTab'
import { createTab } from '../Tab/createTab'
import type { DiffTab } from '../Tab/DiffTab'
import type { StoredTab } from './StoredTab'
import { tabNameFor } from '../Name/tabNameFor'

// A stored tab as a live one.
export function tabFromStored(stored: StoredTab): DiffTab {
  if ('kind' in stored) return createSnippetTab({ snippetId: stored.snippetId })
  const tab = createTab(stored.snapshot, { diffSaved: stored.diffSaved })
  const named = { ...tab, entryId: stored.entryId }
  return { ...named, customTitle: tabNameFor(named, stored.customTitle) }
}
