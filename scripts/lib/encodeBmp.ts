// NSIS needs BMP and no dependency would produce one: 24-bit BGR, bottom-up,
// from Electron's top-down BGRA bitmap.
const HEADER_BYTES = 54
const DIB_BYTES = 40
const PIXELS_PER_METRE = 2835

export interface Bitmap {
  readonly bgra: Buffer
  readonly width: number
  readonly height: number
}

function stampHeader(target: Buffer, { width, height }: Bitmap, pixelBytes: number): void {
  target.write('BM', 0)
  target.writeUInt32LE(HEADER_BYTES + pixelBytes, 2)
  target.writeUInt32LE(HEADER_BYTES, 10)
  target.writeUInt32LE(DIB_BYTES, 14)
  target.writeInt32LE(width, 18)
  target.writeInt32LE(height, 22)
  target.writeUInt16LE(1, 26)
  target.writeUInt16LE(24, 28)
  target.writeUInt32LE(pixelBytes, 34)
  target.writeInt32LE(PIXELS_PER_METRE, 38)
  target.writeInt32LE(PIXELS_PER_METRE, 42)
}

function bgrRow({ bgra, width }: Bitmap, sourceRow: number, rowSize: number): Buffer {
  const row = Buffer.alloc(rowSize)
  for (let x = 0; x < width; x++) {
    bgra.copy(row, x * 3, (sourceRow * width + x) * 4, (sourceRow * width + x) * 4 + 3)
  }
  return row
}

export function encodeBmp(bitmap: Bitmap): Buffer {
  const rowSize = (bitmap.width * 3 + 3) & ~3
  const pixelBytes = rowSize * bitmap.height
  const header = Buffer.alloc(HEADER_BYTES)
  stampHeader(header, bitmap, pixelBytes)
  const rows = Array.from({ length: bitmap.height }, (...[, index]) =>
    bgrRow(bitmap, bitmap.height - 1 - index, rowSize)
  )
  return Buffer.concat([header, ...rows])
}
