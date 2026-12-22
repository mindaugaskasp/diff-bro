export interface ReaderLimits {
  // The whole .xlsx, compressed.
  readonly maxInputBytes: number
  // One inflated part.
  readonly maxEntryBytes: number
  // Every inflated part together.
  readonly maxTotalBytes: number
  // Inflated over compressed, per part.
  readonly maxRatio: number
  // Per sheet.
  readonly maxCells: number
  readonly maxMetaCells: number
}
