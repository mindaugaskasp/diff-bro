import { createCipheriv, randomBytes } from 'node:crypto'
import type { Box } from '../Domain/Box'

const NONCE_BYTES = 12

// AES-256-GCM. The box is ciphertext then the sixteen-byte tag, as WebCrypto
// lays it out; what it is bound to is authenticated with it and never kept in
// it, so changing an entry's metadata makes the entry unopenable.
export function sealText(key: Uint8Array, plaintext: string, bound: string): Box {
  const nonce = randomBytes(NONCE_BYTES)
  const cipher = createCipheriv('aes-256-gcm', key, nonce)
  cipher.setAAD(Buffer.from(bound))
  const sealed = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
    cipher.getAuthTag()
  ])
  return { iv: nonce.toString('base64'), ['data']: sealed.toString('base64') }
}
