const QUAD = 4

// Tolerant: standard or URL-safe, whitespace anywhere, padding optional. Throws
// on anything else, and on bytes that are not UTF-8.
export function base64Decode(text: string): string {
  const cleaned = text.replaceAll(/\s+/g, '').replaceAll('-', '+').replaceAll('_', '/')
  const padded = cleaned.padEnd(cleaned.length + ((QUAD - (cleaned.length % QUAD)) % QUAD), '=')
  const bytes = Uint8Array.from(atob(padded), (character) => character.codePointAt(0) ?? 0)
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
}
