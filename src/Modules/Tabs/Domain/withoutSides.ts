import type { TabSnapshot } from './TabSnapshot'

// A comparison with its two files gone and nothing else: pasted text, the
// mode and the view are the reader's own work.
export function withoutSides(snapshot: TabSnapshot): TabSnapshot {
  return { ...snapshot, left: null, right: null }
}
