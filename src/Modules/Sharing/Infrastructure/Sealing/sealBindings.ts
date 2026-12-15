import { hkdfSync } from 'node:crypto'
import { SHARE_FORMAT } from '../../Domain/Sealing/shareFormat.ts'

const KEY_BYTES = 32

// What each layer of a sealed file is bound to. The content is bound to the
// audience; each wrapped key also to the one recipient it was wrapped for, so
// a key lifted from another entry fails. The signature covers the payload,
// then the audience.
export const sealBindings = {
  content: (audience: string): Buffer => Buffer.from(`${SHARE_FORMAT}|${audience}`),
  wrappedKey: (recipient: string, audience: string): Buffer =>
    Buffer.from(`${SHARE_FORMAT}|${recipient}|${audience}`),
  signedBytes: (payload: Uint8Array, audience: string): Buffer =>
    Buffer.concat([payload, Buffer.from(audience)]),
  wrapKey: (secret: Uint8Array, salt: Uint8Array): Buffer =>
    Buffer.from(hkdfSync('sha256', secret, salt, SHARE_FORMAT, KEY_BYTES))
}
