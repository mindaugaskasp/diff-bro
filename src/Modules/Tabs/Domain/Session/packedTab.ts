import type { DiffTab } from '../Tab/DiffTab'
import { isBlank } from '../Tab/isBlank'
import { isHalfLoaded } from '../Tab/isHalfLoaded'
import type { StoredDiffTab, StoredSnippetTab } from './StoredTab'
import type { TabSnapshot } from '../Tab/TabSnapshot'
import { withoutSides } from '../Tab/withoutSides'

export interface LiveDocument {
  readonly snapshot: TabSnapshot
  readonly ['diffSaved']: boolean
}

type Packed = Omit<StoredDiffTab, 'active'> | Omit<StoredSnippetTab, 'active'>

const textOf = (held: unknown): string => (typeof held === 'string' ? held : '')

// A tab with one file loaded is reset on the way out, so that nothing is
// written that would be thrown away on the way back.
const keptSnapshot = (snapshot: TabSnapshot): TabSnapshot =>
  isHalfLoaded({ snapshot }) ? withoutSides(snapshot) : snapshot

function packedDiff(tab: DiffTab, live: LiveDocument | null): Packed | null {
  const snapshot = keptSnapshot(live ? live.snapshot : tab.snapshot)
  // The tour's sample is never kept, saved or not.
  if (tab.sample === true || isBlank({ snapshot })) return null
  const entryId = textOf(tab.entryId)
  return {
    customTitle: textOf(tab.customTitle),
    entryId: entryId === '' ? null : entryId,
    diffSaved: live ? live.diffSaved : tab.diffSaved,
    snapshot
  }
}

// A tab as it is stored, or null for one not worth bringing back. The
// tab shown is taken of the live document: a tab's own copy is renewed
// only when tabs switch, so the one being worked in is stale.
export function packedTab(tab: DiffTab, live: LiveDocument | null): Packed | null {
  if (tab.kind !== 'snippet') return packedDiff(tab, live)
  const snippetId = tab.snippet?.id ?? ''
  return snippetId === '' ? null : { kind: 'snippet', snippetId }
}
