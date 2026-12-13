import type { Band } from '../Domain/Band'
import type { Pane } from './Scroller'

// The lines picked in a pane, as the pixels they take. Both panes of a
// diff editor scroll as one, so a band read from either holds for the
// picture. A bare caret is no choice of lines and reads as none.
export function selectedBand(pane: Pane | null | undefined): Band | null {
  const picked = pane?.selection()
  if (!pane || !picked || picked.isEmpty) return null
  const top = pane.topOfLine(Math.min(picked.startLine, picked.endLine))
  const bottom = pane.topOfLine(Math.max(picked.startLine, picked.endLine) + 1)
  return bottom > top ? { top, bottom } : null
}
