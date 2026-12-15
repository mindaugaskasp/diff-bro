import { createHash } from 'node:crypto'

const HEX_DIGITS = 32

// The whole recipient set as one value. The signature and both bindings
// commit to this, not to one fingerprint, which is what stops a sealed file
// being addressed again: edit the list and none of them match. Sorted, so a
// set digests the same however it was ordered.
export function audienceOf(fingerprints: readonly string[]): string {
  const sorted = Array.from(new Set(fingerprints)).toSorted()
  return createHash('sha256').update(sorted.join('|')).digest('hex').slice(0, HEX_DIGITS)
}
