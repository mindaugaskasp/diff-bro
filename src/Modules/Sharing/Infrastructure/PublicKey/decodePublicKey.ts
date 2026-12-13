import { KEY_ENVELOPE_PREFIX } from './keyEnvelopePrefix.ts'

type Fields = Readonly<Record<string, unknown>>

// Throws for text that is not a key envelope. Nothing in what it gives back
// is trusted: a fingerprint is always recomputed.
export function decodePublicKey(text: unknown): Fields {
  const trimmed = String(text).trim()
  if (!trimmed.startsWith(KEY_ENVELOPE_PREFIX)) throw new Error('not a key envelope')
  const encoded = trimmed.slice(KEY_ENVELOPE_PREFIX.length)
  const decoded: unknown = JSON.parse(Buffer.from(encoded, 'base64').toString('utf8'))
  if (typeof decoded !== 'object' || decoded === null) throw new Error('not a key envelope')
  return { ...decoded }
}
