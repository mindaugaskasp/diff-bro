const HEX = /^[0-9a-f]+$/i

// Hex of even length, else Base64 with any whitespace in it. Null when neither
// gives a byte.
export function keyMaterialBytes(text: string): Uint8Array | null {
  const trimmed = text.trim()
  if (trimmed === '') return null
  if (HEX.test(trimmed) && trimmed.length % 2 === 0) return Buffer.from(trimmed, 'hex')
  const bytes = Buffer.from(trimmed.replaceAll(/\s+/g, ''), 'base64')
  return bytes.length > 0 ? bytes : null
}
