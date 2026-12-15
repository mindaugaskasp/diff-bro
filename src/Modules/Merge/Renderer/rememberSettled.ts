import type { Panes } from './Panes'
import { regionText } from './regionText'

// What each region reads as while it is settled, so a later edit to one is
// something to compare against.
export function rememberSettled(panes: Panes): void {
  const editor = panes.editors.merged
  if (!editor) return
  const texts = panes.ids.merged.map((id) => regionText(editor, id))
  panes.settled.splice(0, panes.settled.length, ...texts)
}
