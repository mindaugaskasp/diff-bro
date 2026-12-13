interface PlistString {
  readonly text: string
  readonly next: number
}

interface Extent {
  readonly count: number
  readonly start: number
}

const KIND = 0xf0
const LOW = 0x0f
// Bytes to a character, by the string's marker: ASCII, then UTF-16BE.
const UNIT_BYTES: ReadonlyMap<number, number> = new Map([
  [0x50, 1],
  [0x60, 2]
])
const INTEGER = 0x10
const WIDEST_INTEGER = 6
const HEADER_BYTES = 8

// A length too long for the marker follows it as an integer object. Its width is
// read off untrusted bytes, and readUIntBE throws past six bytes or past the end.
function trailingExtent(bytes: Buffer, offset: number): Extent | null {
  const marker = bytes[offset] ?? 0
  const width = 1 << (marker & LOW)
  if ((marker & KIND) !== INTEGER || width > WIDEST_INTEGER) return null
  if (offset + 1 + width > bytes.length) return null
  return { count: bytes.readUIntBE(offset + 1, width), start: offset + 1 + width }
}

function extentAt(bytes: Buffer, index: number): Extent | null {
  const count = bytes.readUInt8(index) & LOW
  return count === LOW ? trailingExtent(bytes, index + 1) : { count, start: index + 1 }
}

function runAt(bytes: Buffer, extent: Extent, unit: number): PlistString | null {
  const end = extent.start + extent.count * unit
  if (end > bytes.length) return null
  const run = bytes.subarray(extent.start, end)
  const text = unit === 1 ? run.toString('utf8') : Buffer.from(run).swap16().toString('utf16le')
  return { text, next: end }
}

// One string object: 0x5X is ASCII and 0x6X is UTF-16BE. The index is in range.
function stringAt(bytes: Buffer, index: number): PlistString | null {
  const unit = UNIT_BYTES.get(bytes.readUInt8(index) & KIND)
  const extent = unit === undefined ? null : extentAt(bytes, index)
  if (unit === undefined || !extent || extent.count === 0) return null
  return runAt(bytes, extent, unit)
}

// macOS writes NSFilenamesPboardType as a binary plist, and it is the only
// flavour that carries every copied file. This walks its string objects and
// does not decode the rest of the format.
export function pathsFromBinaryPlist(bytes: Buffer): string[] {
  if (bytes.subarray(0, 6).toString('latin1') !== 'bplist') return []
  const paths: string[] = []
  let index = HEADER_BYTES
  while (index < bytes.length) {
    const found = stringAt(bytes, index)
    if (found?.text.startsWith('/') === true) paths.push(found.text)
    index = found ? found.next : index + 1
  }
  return paths
}
