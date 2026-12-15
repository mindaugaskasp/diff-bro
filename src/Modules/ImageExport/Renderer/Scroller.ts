import type { Band } from '../Domain/Band'

interface PaneSelection {
  readonly startLine: number
  readonly endLine: number
  // A bare caret: a press, and not a choice of lines.
  readonly isEmpty: boolean
}

// A pane of an editor, by what a picture asks of it.
export interface Pane {
  readonly selection: () => PaneSelection | null
  // Pixels from the top of the content to the top of a line.
  readonly topOfLine: (line: number) => number
  readonly scrollHeight: () => number
  readonly viewHeight: () => number
  readonly scrollTop: () => number
  readonly scrollTo: (top: number) => void
  readonly element?: (() => Element | null) | undefined
  readonly onSelectionChange?: ((listener: () => void) => void) | undefined
}

// The handle a viewer gives the camera: taking a tall view means
// scrolling it between shots, and only the viewer holds what scrolls.
export interface Scroller {
  readonly contentHeight: () => number
  readonly viewportHeight: () => number
  readonly scrollTop: () => number
  readonly scrollTo: (top: number) => void
  // The lines picked, as the pixels they take; null for the whole view.
  readonly selection: () => Band | null
  // The box the picture is cut from.
  readonly viewportElement: () => Element | null
  // Whole screens of columns a picture cannot reach.
  readonly hiddenColumns?: (() => number) | undefined
}
