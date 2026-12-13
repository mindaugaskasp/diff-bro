import type { TabLike } from './DiffTab'

// One file slot filled and the other not, whatever was pasted. A state to
// be in and not one to come back to: after a restart the empty slot has
// no memory of what was about to be picked.
export function isHalfLoaded(tab: TabLike): boolean {
  const held = tab?.snapshot
  return held !== undefined && Boolean(held.left) !== Boolean(held.right)
}
