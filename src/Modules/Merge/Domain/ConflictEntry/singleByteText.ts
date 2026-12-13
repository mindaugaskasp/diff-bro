const CHUNK = 8192

// Bytes as text, one character a byte. The markers of a conflict and the
// line ends around them are ASCII, and no byte of a longer UTF-8 sequence is,
// so regions are counted on this as they would be on the decoded file.
export function singleByteText(bytes: Uint8Array): string {
  const chunks: string[] = []
  for (let start = 0; start < bytes.byteLength; start += CHUNK) {
    chunks.push(String.fromCodePoint(...bytes.subarray(start, start + CHUNK)))
  }
  return chunks.join('')
}
