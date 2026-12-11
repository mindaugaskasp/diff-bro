const HEADER_BYTES = 20
const WIDE_AT = 16

// Windows CF_HDROP: a 20-byte DROPFILES header (offset, drop point, fNC, fWide)
// and a double-null-terminated UTF-16LE path list.
export function hdrop(paths: readonly string[]): Buffer {
  const header = Buffer.alloc(HEADER_BYTES)
  header.writeUInt32LE(HEADER_BYTES, 0)
  header.writeUInt32LE(1, WIDE_AT)
  const joined = paths.map((path) => path.replaceAll('/', '\\')).join('\0')
  return Buffer.concat([header, Buffer.from(`${joined}\0\0`, 'utf16le')])
}
