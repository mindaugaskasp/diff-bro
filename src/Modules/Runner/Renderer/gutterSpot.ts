import type { LineRange } from '../Domain/Line/LineRange'

interface Disposable {
  dispose(): void
}

type Listening<TEvent> = (listener: (event: TEvent) => void) => Disposable

export interface Hover {
  readonly target?: { readonly position?: { readonly lineNumber?: number } | null } | null
}

// Monaco's editor, by what the gutter asks of it and under Monaco's own names.
export interface GutterEditor {
  readonly onMouseMove: Listening<Hover>
  readonly onMouseLeave: Listening<unknown>
  readonly onDidScrollChange: Listening<unknown>
  readonly ['getDomNode']: () => {
    readonly ['getBoundingClientRect']: () => { top: number; left: number }
  } | null
  readonly ['getLayoutInfo']: () => { lineNumbersLeft: number; lineNumbersWidth: number }
  readonly ['getTopForLineNumber']: (line: number) => number
  readonly ['getScrollTop']: () => number
  readonly ['getOption']: (option: number) => unknown
}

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
