import { anchorRange } from './anchorRange'
import type { MergeEditor } from './MergeEditor'
import type { Panes } from './Panes'
import { regionDrawing } from './regionDrawing'
import { rememberSettled } from './rememberSettled'
import { rulerColors } from './rulerColors'

// The regions start where our side put them. From here the editor keeps
// their ranges right and nothing reads the text for them again.
export function seedRegions(panes: Panes, editor: MergeEditor): void {
  const colors = rulerColors()
  const { regions, regionSpans } = panes.merge
  const seeded = regionSpans.map(({ line, count }, index) => ({
    range: anchorRange(line, count, editor),
    options: regionDrawing(
      regions.slice(index, index + 1).some((region) => region.isResolved),
      index === 0,
      colors
    )
  }))
  panes.ids.merged.splice(0, panes.ids.merged.length, ...editor.decorate([], seeded))
  rememberSettled(panes)
}
