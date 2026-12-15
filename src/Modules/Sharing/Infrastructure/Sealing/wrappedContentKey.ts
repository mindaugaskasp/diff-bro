import {
  type KeyObject,
  createCipheriv,
  createPublicKey,
  diffieHellman,
  randomBytes
} from 'node:crypto'
import type { WrappedKey } from '../../Domain/Sealing/WrappedKey.ts'
import { sealBindings } from './sealBindings.ts'

export interface Recipient {
  readonly fingerprint: string
  readonly box: string
}

const SALT_BYTES = 16
const NONCE_BYTES = 12

// The content key, wrapped for one recipient under a shared ephemeral key.
// Each recipient's own agreement key makes their secret, and so their wrap,
// distinct.
export function wrappedContentKey(
  contentKey: Uint8Array,
  ephemeral: KeyObject,
  { recipient, audience }: { recipient: Recipient; audience: string }
): WrappedKey {
  const secret = diffieHellman({ privateKey: ephemeral, publicKey: createPublicKey(recipient.box) })
  const salt = randomBytes(SALT_BYTES)
  const nonce = randomBytes(NONCE_BYTES)
  const cipher = createCipheriv('aes-256-gcm', sealBindings.wrapKey(secret, salt), nonce)
  cipher.setAAD(sealBindings.wrappedKey(recipient.fingerprint, audience))
  const wrapped = Buffer.concat([cipher.update(contentKey), cipher.final()])
  return {
    to: recipient.fingerprint,
    salt: salt.toString('base64'),
    iv: nonce.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    key: wrapped.toString('base64')
  }
}
