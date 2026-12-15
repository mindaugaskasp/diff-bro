import type { Size } from './Rect'

const BYTES_A_PIXEL = 4

const isSizeOf = (byteLength: number, size: Size): boolean =>
  byteLength === size.width * size.height * BYTES_A_PIXEL

// The size of a shot's rows. The area taken times the display's scale is
// exact, and the length of the rows proves it; only where that disagrees
// is the shot measured. A size got wrong does not fail: it shears every
// row of the joined picture.
export function shotSize(
  byteLength: number,
  expected: Size,
  measure: () => Size | null
): Size | null {
  if (isSizeOf(byteLength, expected)) return expected
  const measured = measure()
  return measured && isSizeOf(byteLength, measured) ? measured : null
}
