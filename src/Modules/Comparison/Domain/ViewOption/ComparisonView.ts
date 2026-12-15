// What the view options read of a comparison.
export interface ComparisonView {
  readonly isReady?: boolean | undefined
  readonly mode?: unknown
  // The viewer the comparison is read by.
  readonly comparableKind?: unknown
  readonly isSideBySide?: boolean | undefined
  readonly canCompareDiagram?: boolean | undefined
  readonly canCompareDeps?: boolean | undefined
  readonly delimitedFormat?: unknown
}
