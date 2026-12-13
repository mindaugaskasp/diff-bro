import type { Band } from '../Domain/Band'
import type { Pane, Scroller } from './Scroller'
import { selectedBand } from './selectedBand'

function firstBand(panes: readonly Pane[]): Band | null {
  for (const pane of panes) {
    const band = selectedBand(pane)
    if (band) return band
  }
  return null
}

// A scroller over one pane, asked for anew each time so that it outlives
// a change of what the pane shows. The selection is the first found among
// the panes given.
export function paneScroller(
  paneOf: () => Pane,
  panesOf: () => readonly Pane[] = () => [paneOf()]
): Scroller {
  return {
    contentHeight: () => paneOf().scrollHeight(),
    viewportHeight: () => paneOf().viewHeight(),
    scrollTop: () => paneOf().scrollTop(),
    scrollTo: (top): void => {
      paneOf().scrollTo(top)
    },
    viewportElement: () => paneOf().element?.() ?? null,
    selection: () => firstBand(panesOf())
  }
}
