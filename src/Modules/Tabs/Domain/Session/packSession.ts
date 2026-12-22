import type { DiffTab } from '../Tab/DiffTab'
import { MAX_SESSION_BYTES } from './maxSessionBytes'
import { MAX_TAB_BYTES } from './maxTabBytes'
import { packedTab } from './packedTab'
import { SESSION_VERSION } from './sessionVersion'
import type { StoredTab } from './StoredTab'
import type { LiveDocument } from './LiveDocument'

export interface PackedSession {
  readonly version: number
  readonly tabs: StoredTab[]
  // Comparisons left out for their size: they will not come back, so
  // their count travels with the session and they do not go quietly.
  readonly ['dropped']: number
}

interface Packing {
  readonly kept: StoredTab[]
  budget: number
  lost: number
}

function packInto(
  packing: Packing,
  tab: DiffTab,
  asked: { live: LiveDocument | null; isActive: boolean }
): void {
  const packed = packedTab(tab, asked.live)
  if (!packed) return
  const size = JSON.stringify(packed).length
  const isTooLarge = !('kind' in packed) && (size > MAX_TAB_BYTES || size > packing.budget)
  if (isTooLarge) {
    Object.assign(packing, { lost: packing.lost + 1 })
    return
  }
  Object.assign(packing, { budget: packing.budget - size })
  packing.kept.push({ ...packed, active: asked.isActive })
}

// The session to store, or null where nothing is worth bringing back.
export function packSession(
  ...[tabs, activeId, live]: [
    readonly DiffTab[] | null | undefined,
    string | null,
    (LiveDocument | null | undefined)?
  ]
): PackedSession | null {
  const packing: Packing = { kept: [], budget: MAX_SESSION_BYTES, lost: 0 }
  for (const tab of tabs ?? []) {
    const isActive = tab.id === activeId
    packInto(packing, tab, { live: isActive ? (live ?? null) : null, isActive })
  }
  if (packing.kept.length === 0) return null
  return { version: SESSION_VERSION, tabs: packing.kept, dropped: packing.lost }
}
