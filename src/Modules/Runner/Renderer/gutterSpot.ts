import type { LineRange } from '../Domain/Line/LineRange'
import type { GutterEditor } from './GutterEditor'

// Where the play button sits: on the hovered line's number, in viewport pixels.
export interface GutterSpot extends LineRange {
  readonly line: number
  readonly top: number
  readonly left: number
  readonly width: number
  // The editor's line height, so the button fills the number's box.
  readonly height: number
}

export interface Hovered {
  readonly line: number
  readonly range: LineRange
  // The editor's line height, which only the editor's own package can ask for.
  readonly height: number
}

export function gutterSpot(editor: GutterEditor, { line, range, height }: Hovered): GutterSpot {
  const box = editor.getDomNode()?.getBoundingClientRect() ?? { top: 0, left: 0 }
  const layout = editor.getLayoutInfo()
  return {
    line,
    ...range,
    top: box.top + editor.getTopForLineNumber(line) - editor.getScrollTop(),
    left: box.left + layout.lineNumbersLeft,
    width: layout.lineNumbersWidth,
    height
  }
}
