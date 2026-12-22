import { takeButtons } from '../Domain/Pane/takeButtons'
import type { Panes } from './Panes'
import type { TakeButton } from '../Domain/Pane/TakeButton'

// Where a side's take buttons go, read off the live editor: on every repaint
// and every scroll.
export function takeLayout(panes: Panes, side: 'ours' | 'theirs'): TakeButton[] {
  const editor = panes.editors[side]
  if (!editor) return []
  return takeButtons({
    spans: panes.spans[side],
    topOf: (line) => editor.topOf(line),
    scrollTop: editor.scrollTop(),
    height: editor.height(),
    current: panes.merge.at
  })
}
