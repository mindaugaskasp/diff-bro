import { KEY_ENVELOPE_PREFIX } from './keyEnvelopePrefix.ts'

export function encodePublicKey(key: unknown): string {
  return KEY_ENVELOPE_PREFIX + Buffer.from(JSON.stringify(key)).toString('base64')
}
