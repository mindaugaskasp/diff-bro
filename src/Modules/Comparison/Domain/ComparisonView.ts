// What the view options read of a comparison, under the names the
// comparison store still keeps them by.
export interface ComparisonView {
  readonly ['ready']?: boolean | undefined
  readonly mode?: unknown
  readonly comparableKind?: unknown
  readonly ['renderSideBySide']?: boolean | undefined
  readonly canCompareDiagram?: boolean | undefined
  readonly canCompareDeps?: boolean | undefined
  readonly delimitedFormat?: unknown
}
