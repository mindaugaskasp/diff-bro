const HEADER_BYTES = 20
const WIDE_AT = 16
const DRIVE_PATH = /^[A-Za-z]:[\\/]/

// Windows Explorer copies files as CF_HDROP: a 20-byte DROPFILES header whose
// first field is the offset to a double-null-terminated path list, and whose
// last says whether those paths are UTF-16.
export function pathsFromHdrop(bytes: Buffer): string[] {
  if (bytes.length < HEADER_BYTES) return []
  const offset = bytes.readUInt32LE(0)
  if (offset < HEADER_BYTES || offset >= bytes.length) return []
  const isWide = bytes.readUInt32LE(WIDE_AT) !== 0
  return bytes
    .subarray(offset)
    .toString(isWide ? 'utf16le' : 'latin1')
    .split('\0')
    .map((path) => path.trim())
    .filter((path) => DRIVE_PATH.test(path) || path.startsWith('\\\\'))
}
