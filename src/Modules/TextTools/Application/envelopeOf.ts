import {
  type TextCryptEnvelope,
  TextCryptEnvelopeSchema
} from '../Contract/TextCryptEnvelopeSchema'

// Null for a blob that is not Base64 of a JSON envelope of this format.
export function envelopeOf(blob: string): TextCryptEnvelope | null {
  try {
    const json: unknown = JSON.parse(Buffer.from(blob, 'base64').toString('utf8'))
    return TextCryptEnvelopeSchema.safeParse(json).data ?? null
  } catch {
    return null
  }
}
