// Some lines in a text: the first, 1-based, and how many. A count of nothing
// is a place between two lines.
export interface Span {
  readonly line: number
  readonly count: number
}
