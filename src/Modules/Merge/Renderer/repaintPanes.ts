import { sideSpans } from '../Domain/Pane/sideSpans'
import type { Panes } from './Panes'
import { regionDrawing } from './regionDrawing'
import { rulerColors } from './rulerColors'
import type { RulerColors } from './rulerColors'
import { sideDrawings } from './sideDrawings'

const FIRST_LINE = { startLineNumber: 1, startColumn: 1, endLineNumber: 1, endColumn: 1 }

function repaintSide(panes: Panes, side: 'ours' | 'theirs', colors: RulerColors): void {
  const { merge, ids, spans } = panes
  const found = sideSpans(merge[side], merge.regions, side)
  spans[side].splice(0, spans[side].length, ...found)
  const drawn = panes.editors[side]?.decorate(
    ids[side],
    sideDrawings(found, merge.regions, side, colors)
  )
  ids[side].splice(0, ids[side].length, ...(drawn ?? []))
}

// Draws the regions again in all three panes. The ranges come back out of
// the decorations: the editor kept them right through every edit. The
// fallback is reached only if an anchor was destroyed, which replacing the
// whole text does.
export function repaintPanes(panes: Panes): void {
  const editor = panes.editors.merged
  if (!editor) return
  const { merge, ids } = panes
  const colors = rulerColors()
  const drawn = merge.regions.map((region, index) => ({
    range: editor.rangeOf(ids.merged[index] ?? '') ?? FIRST_LINE,
    options: regionDrawing(region.isResolved, index === merge.at, colors)
  }))
  ids.merged.splice(0, ids.merged.length, ...editor.decorate(ids.merged, drawn))
  repaintSide(panes, 'ours', colors)
  repaintSide(panes, 'theirs', colors)
}
