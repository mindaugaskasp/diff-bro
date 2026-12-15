import { isPointRange } from './isPointRange'
import type { MergeEditor } from './MergeEditor'
import { wholeLines } from './wholeLines'

// How a region reads now. An insertion point holds none of the file, so it
// reads as nothing: asking for "its" line would hand back the stable line
// that sits there.
export function regionText(editor: MergeEditor, id: string): string {
  const range = editor.rangeOf(id)
  return range && !isPointRange(range) ? editor.textIn(wholeLines(editor, range)) : ''
}
