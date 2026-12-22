// What a serialiser accepts. A tree read from a DOM in the middle of an edit can
// be half-formed, so every field may be missing.
export interface InlineDraft {
  readonly type?: string
  readonly text?: string
  readonly inlines?: readonly InlineDraft[]
  readonly label?: string
  readonly href?: string
}
