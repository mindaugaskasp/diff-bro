import type { Bitmap } from './Bitmap'
import { MAX_STITCH_HEIGHT } from './maxStitchHeight'
import { MAX_STITCH_PIXELS } from './maxStitchPixels'

const BYTES_A_PIXEL = 4

// The rows of all the strips together where each is as wide as the first
// and has rows, or null.
function stackedHeight(strips: readonly Bitmap[], width: number): number | null {
  const isStackable = strips.every((strip) => strip.width === width && strip.height > 0)
  return isStackable ? strips.reduce((height, strip) => height + strip.height, 0) : null
}

const isHoldable = (width: number, height: number): boolean =>
  width > 0 && height <= MAX_STITCH_HEIGHT && width * height <= MAX_STITCH_PIXELS

const hasWholeRows = (strip: Bitmap): boolean =>
  strip.rows.length === strip.width * strip.height * BYTES_A_PIXEL

function joinedRows(strips: readonly Bitmap[], byteLength: number): Uint8Array {
  const rows = new Uint8Array(byteLength)
  let offset = 0
  for (const strip of strips) {
    rows.set(strip.rows, offset)
    offset += strip.rows.length
  }
  return rows
}

// The strips of a tall picture joined top to bottom: raw rows, so a join
// is one after another. Null where they cannot be one picture. The sizes
// are checked from what each strip says of itself before any row is
// touched: the point is not to hold a picture too large, not to notice
// afterwards.
export function stitchBitmaps(strips: readonly Bitmap[]): Bitmap | null {
  const width = strips[0]?.width ?? 0
  const height = stackedHeight(strips, width)
  if (height === null || !isHoldable(width, height)) return null
  if (!strips.every(hasWholeRows)) return null
  return { rows: joinedRows(strips, width * height * BYTES_A_PIXEL), width, height }
}
