import { paneScroller } from './paneScroller'
import type { Pane, Scroller } from './Scroller'
import { selectedBand } from './selectedBand'

// A scroller over both panes of a diff editor: it scrolls by the modified
// one and reads the selection from the pane last picked in. Each pane
// keeps its own selection and neither clears the other's, so the first
// found would be the one picked first. Before either is touched there is
// nothing later to go by, and the panes are looked through in turn.
export function diffPaneScroller(panes: { modified: Pane; original: Pane }): Scroller {
  const both = [panes.modified, panes.original]
  let latest: Pane | null = null
  for (const pane of both) {
    pane.onSelectionChange?.(() => {
      latest = pane
    })
  }
  const scroller = paneScroller(
    () => panes.modified,
    () => both
  )
  return { ...scroller, selection: () => (latest ? selectedBand(latest) : scroller.selection()) }
}
