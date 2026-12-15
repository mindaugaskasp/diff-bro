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

const MEBIBYTE = 1024 * 1024

export const READER_DEFAULTS: ReaderLimits = {
  maxInputBytes: 100 * MEBIBYTE,
  maxEntryBytes: 256 * MEBIBYTE,
  maxTotalBytes: 512 * MEBIBYTE,
  maxRatio: 500,
  maxCells: 2_000_000,
  maxMetaCells: 100_000
}
