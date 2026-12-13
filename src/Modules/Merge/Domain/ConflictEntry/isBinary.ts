const SNIFFED_BYTES = 8192

// A NUL in the first eight kilobytes means this is not text. git calls the
// tool for a binary conflict as readily as a text one, and decoding one
// replaces every invalid byte: writing that back destroys the file.
export function isBinary(bytes: Uint8Array): boolean {
  return bytes.subarray(0, SNIFFED_BYTES).includes(0)
}
