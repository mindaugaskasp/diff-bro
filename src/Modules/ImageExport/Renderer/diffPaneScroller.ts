import { paneScroller } from './paneScroller'
import type { Pane, Scroller } from './Scroller'
import { selectedBand } from './selectedBand'

// By the pane last picked in: neither clears the other's selection.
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
