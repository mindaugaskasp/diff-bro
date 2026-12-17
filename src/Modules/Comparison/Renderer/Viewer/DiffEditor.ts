import type { LineChange } from '../../Domain/Toolbar/diffLineStats'

export interface EditorSide {
  readonly text: string
  readonly language: string
}

export interface EditorView {
  readonly isSideBySide: boolean
  readonly shouldIgnoreTrimWhitespace: boolean
}

// The diff editor, by what the comparison does with it.
export interface DiffEditor {
  // Shows two texts in place of whatever it showed.
  show: (left: EditorSide, right: EditorSide) => void
  setView: (view: EditorView) => void
  // Kept while another tab is in front; shown again, it lays itself out.
  setShown: (isShown: boolean) => void
  // Called with the changed blocks each time the editor has compared; null
  // before its first comparison has come back.
  onDiff: (listener: (changes: readonly LineChange[] | null) => void) => void
  // Called with the line the cursor stands on in the changed text.
  onCursor: (listener: (line: number) => void) => void
  // Puts the cursor on a line of the changed text and brings it into view.
  goToLine: (line: number) => void
  dispose: () => void
}

// Makes the editor in an element. It is asked for in a component's setup,
// since the editor follows the app's zoom, typeface and theme.
export interface DiffWorkbench {
  open: (host: HTMLElement, view: EditorView) => DiffEditor
}
