const SNIFFED_BYTES = 8192

// A NUL byte in the first eight kilobytes means this is not text.
export function isBinaryHead(bytes: Uint8Array): boolean {
  return bytes.subarray(0, SNIFFED_BYTES).includes(0)
}
