import type { IdentityCrypto } from './Ports/IdentityCrypto'
import type { Keychain } from './Ports/Keychain'

const PLAIN_PREFIX = 'plain:'

interface SecretPorts {
  readonly keychain: Keychain
  readonly crypto: Pick<IdentityCrypto, 'text' | 'bytes'>
}

// A secret as it is kept: wrapped by the keychain, or as it is and marked
// plain where there is none.
function wrappedSecret({ keychain, crypto }: SecretPorts, json: string): Uint8Array {
  return keychain.isAvailable() ? keychain.wrap(json) : crypto.bytes(PLAIN_PREFIX + json)
}

// Null for a plain secret while the keychain works: it was moved in or
// planted, and is refused rather than adopted. Throws for one that will not
// unwrap.
function unwrappedSecret({ keychain, crypto }: SecretPorts, kept: Uint8Array): string | null {
  const text = crypto.text(kept)
  if (!text.startsWith(PLAIN_PREFIX)) return keychain.unwrap(kept)
  return keychain.isAvailable() ? null : text.slice(PLAIN_PREFIX.length)
}

export const secretText = { wrapped: wrappedSecret, unwrapped: unwrappedSecret }
