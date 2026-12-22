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
