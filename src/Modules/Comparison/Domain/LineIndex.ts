import type { DigestSide } from './DigestSide'

// A file by its lines: where each starts, how many bytes of it can be shown,
// and its digest. About sixteen bytes a line; the file itself is never held.
export interface LineIndex extends DigestSide {
  readonly path: string
  // The byte offset of each line's first byte.
  readonly offsets: Float64Array
  // The bytes of each line's content, without its terminator, clipped to
  // what can be shown.
  readonly lengths: Uint32Array
  readonly bytesScanned: number
  // The line cap was reached before the end of the file.
  readonly isTruncated: boolean
}
