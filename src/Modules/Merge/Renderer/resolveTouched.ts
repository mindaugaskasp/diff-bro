import { touchedRegions } from '../Domain/Region/touchedRegions'
import type { MergeEditor } from './MergeEditor'
import type { Panes } from './Panes'
import { regionText } from './regionText'
import { rememberSettled } from './rememberSettled'

// Typing over a conflict answers it. Without this a reader who typed the
// resolution still had to press a button before the file could be saved.
export function resolveTouched(panes: Panes, editor: MergeEditor): void {
  const current = panes.ids.merged.map((id) => regionText(editor, id))
  const touched = touchedRegions(panes.merge.regions, current, panes.settled)
  for (const index of touched) panes.merge.markResolved(index)
  if (touched.length > 0) rememberSettled(panes)
}
