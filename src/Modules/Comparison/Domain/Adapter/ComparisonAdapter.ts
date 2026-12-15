// A file as it was loaded: text, a parsed workbook, or only a path where
// it is too large to hold.
export interface LoadedFile {
  readonly name?: unknown
  readonly kind?: unknown
  readonly content?: unknown
  // The grid main parsed, where the file is a workbook.
  readonly sheets?: unknown
  readonly path?: unknown
  readonly size?: unknown
}

// What a viewer compares: its kind, and what that kind carries.
export interface Comparable {
  readonly kind: string
  readonly [carried: string]: unknown
}

// Reads one kind of file. It turns a loaded file into what a viewer
// compares, and says what "unchanged on disk" means for that kind.
export interface ComparisonAdapter<TFile extends LoadedFile = LoadedFile> {
  readonly id: string
  // The kind of what it hands a viewer.
  readonly kind: string
  isMatch(file: TFile | null | undefined): boolean
  comparableOf(file: TFile): Comparable
  isSameContent(first: TFile | null | undefined, second: TFile | null | undefined): boolean
}
