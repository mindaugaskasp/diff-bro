import { closestOf } from './closestOf'
import type { WindowDrop } from './WindowDrop'

// A row becomes the comparison, so it counts only when released on the
// column it will be compared in; a file may land anywhere.
export function isInDiffRegion(dropped: WindowDrop): boolean {
  return Boolean(closestOf(dropped.target, '[data-drop-region="diff"]'))
}
