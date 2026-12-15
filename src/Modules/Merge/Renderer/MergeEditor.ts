import type { Decoration } from './Decoration'
import type { EditorRange } from './EditorRange'

// One pane's editor, by what a merge does with it. The app hands in the real
// one: the module names no editor.
export interface MergeEditor {
  readonly text: () => string
  readonly setText: (text: string) => void
  // The one line ending the text is kept with.
  readonly eol: () => string
  readonly lineCount: () => number
  // The column after a line's last character.
  readonly lineEnd: (line: number) => number
  readonly textIn: (range: EditorRange) => string
  // Where a decoration sits now: the editor moves it through every edit.
  readonly rangeOf: (id: string) => EditorRange | null
  readonly decorate: (removed: readonly string[], added: readonly Decoration[]) => string[]
  readonly replace: (range: EditorRange, text: string) => void
  readonly onScroll: (listener: () => void) => void
  readonly onChange: (listener: () => void) => void
  readonly topOf: (line: number) => number
  readonly height: () => number
  readonly scrollTop: () => number
  readonly scrollTo: (top: number) => void
  // Brings a line to the middle, puts the caret on it and takes the focus.
  readonly reveal: (line: number) => void
  readonly dispose: () => void
}
