import { uuidBytes } from './uuidBytes'
import { uuidText } from './uuidText'

// Canonical, 32 hex digits, braced, a urn or 0x-prefixed; '' when it is no UUID.
export function toCanonicalUuid(text: string): string {
  const hex = text
    .trim()
    .toLowerCase()
    .replace(/^urn:uuid:/, '')
    .replaceAll(/^\{|\}$/g, '')
    .replace(/^0x/, '')
    .replaceAll('-', '')
  return /^[0-9a-f]{32}$/.test(hex) ? uuidText(uuidBytes(hex)) : ''
}
