import type { Size } from './Rect'

// Every PNG starts with eight bytes of signature and a first chunk: four
// bytes of length, the letters IHDR, then width and height as 32 bits
// each, the high byte first.
const TAG_OFFSET = 12
const WIDTH_OFFSET = 16
const TAG = [0x49, 0x48, 0x44, 0x52]

// The size a PNG says it is, read from its own header and not asked of
// the image, whose answer means device pixels on one platform and not on
// another. Null for bytes that are no PNG header.
export function pngDimensions(bytes: Uint8Array | null | undefined): Size | null {
  if (!bytes || bytes.length < WIDTH_OFFSET + 8) return null
  if (!TAG.every((letter, place) => bytes[TAG_OFFSET + place] === letter)) return null
  const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  return { width: header.getUint32(WIDTH_OFFSET), height: header.getUint32(WIDTH_OFFSET + 4) }
}
