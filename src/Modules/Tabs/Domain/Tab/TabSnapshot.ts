// One side of a comparison as a tab holds it.
export interface TabSide {
  readonly name?: unknown
  readonly path?: unknown
  readonly kind?: unknown
  readonly content?: unknown
  readonly sheets?: unknown
  readonly ['edited']?: unknown
  readonly diskContent?: unknown
}

// The comparison a tab holds: the whole of it, as the comparison's own
// store hands it over and takes it back.
export interface TabSnapshot {
  readonly mode?: unknown
  readonly left?: TabSide | null | undefined
  readonly right?: TabSide | null | undefined
  readonly pasteLeft?: unknown
  readonly pasteRight?: unknown
  readonly pasteLeftFile?: TabSide | null | undefined
  readonly pasteRightFile?: TabSide | null | undefined
  readonly pasteLeftName?: unknown
  readonly pasteRightName?: unknown
  readonly ['renderSideBySide']?: unknown
  readonly ['ignoreTrimWhitespace']?: unknown
  readonly ['semanticView']?: unknown
}
