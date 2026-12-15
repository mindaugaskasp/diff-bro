import type { EditorRange } from './EditorRange'

// How some text is drawn. The app's editor turns it into its own words.
export interface Drawing {
  readonly className: string
  readonly isWholeLine?: boolean
  // The class of the strip beside the lines.
  readonly edgeClassName?: string
  // A mark in the scrollbar: painted on a canvas, so a colour and not a token.
  readonly rulerColor?: string
  // Stays as it is when text is typed at its edges.
  readonly isFixedAtEdges?: boolean
}

export interface Decoration {
  readonly range: EditorRange
  readonly options: Drawing
}
