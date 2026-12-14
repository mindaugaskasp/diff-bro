import { linesFor } from '../Domain/Region/linesFor'
import { anchorRange } from './anchorRange'
import type { EditorRange } from './EditorRange'
import { isPointRange } from './isPointRange'
import type { MergeEditor } from './MergeEditor'
import type { Panes } from './Panes'
import { regionDrawing } from './regionDrawing'
import { rulerColors } from './rulerColors'
import { writtenLines } from './writtenLines'

interface Placed {
  readonly editor: MergeEditor
  readonly index: number
  readonly id: string
  readonly isResolved: boolean
  readonly start: number
  readonly count: number
}

// Puts the region's decoration back over exactly the lines just written. The
// editor grows a decoration around inserted text by a rule of its own, and
// what comes back does not mean what these ranges mean: an insert at an
// empty region came back as two lines, and the next answer to that region
// deleted the line after it.
function reanchor(panes: Panes, { editor, index, id, isResolved, start, count }: Placed): void {
  const drawn = {
    range: anchorRange(start, count, editor),
    options: regionDrawing(isResolved, index === panes.merge.at, rulerColors())
  }
  panes.ids.merged.splice(index, 1, ...editor.decorate([id], [drawn]))
}

interface Answering {
  readonly editor: MergeEditor
  readonly id: string
  readonly isResolved: boolean
  readonly range: EditorRange
  readonly lines: readonly string[]
}

// Where an answer goes and what it puts there, or null for a region that is
// not there or an answer that is not one of the four.
function answering(...[panes, index, choice]: [Panes, number, unknown]): Answering | null {
  const editor = panes.editors.merged
  const region = panes.merge.regions[index]
  const id = panes.ids.merged[index]
  if (!editor || !region || id === undefined) return null
  const range = editor.rangeOf(id)
  const lines = linesFor(region, choice)
  return range && lines ? { editor, id, isResolved: region.isResolved, range, lines } : null
}

// One answer, put where the region sits now.
export function answerRegion(...[panes, index, choice]: [Panes, number, unknown]): void {
  const found = answering(panes, index, choice)
  if (!found) return
  const { editor, id, isResolved, range, lines } = found
  const count = writtenLines({ editor, range, lines, isEmpty: isPointRange(range) })
  reanchor(panes, { editor, index, id, isResolved, start: range.startLineNumber, count })
  panes.merge.markResolved(index)
}
