import type { Digest } from './Digest'
import { DigestBuilder } from './DigestBuilder'

// The digest of a whole line already in hand.
export function digestBytes(bytes: Uint8Array): Digest {
  const hash = new DigestBuilder()
  for (const byte of bytes) hash.absorb(byte)
  return hash.digest()
}
