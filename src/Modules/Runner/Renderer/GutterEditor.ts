import type { Hover } from './Hover'
import type { Listening } from './Listening'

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
