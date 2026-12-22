import type { ReaderLimits } from './ReaderLimits'
const MEBIBYTE = 1024 * 1024

export const READER_DEFAULTS: ReaderLimits = {
  maxInputBytes: 100 * MEBIBYTE,
  maxEntryBytes: 256 * MEBIBYTE,
  maxTotalBytes: 512 * MEBIBYTE,
  maxRatio: 500,
  maxCells: 2_000_000,
  maxMetaCells: 100_000
}
