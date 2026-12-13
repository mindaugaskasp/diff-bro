const ZIP_MAGIC = [0x50, 0x4b, 0x03, 0x04]

// By its extension and its first four bytes together, so a plain .zip is
// not read as a workbook.
export function isXlsxArchive(name: string, bytes: Uint8Array): boolean {
  return /\.xlsx$/iu.test(name) && ZIP_MAGIC.every((byte, place) => bytes[place] === byte)
}
