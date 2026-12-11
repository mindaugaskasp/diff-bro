import { z } from '../../../Shared/Kernel/z'
import { TEXT_LIMITS } from './textLimits'

const Base64Schema = z.string().max(TEXT_LIMITS.blob)

// The diffbro-textcrypt/1 blob a user keeps: Base64 of this, as JSON. Only the
// authenticated algorithm is on the allowlist, so a blob claiming another is
// refused rather than decrypted without integrity.
export const TextCryptEnvelopeSchema = z.object({
  format: z.literal('diffbro-textcrypt/1'),
  algo: z.literal('aes-256-gcm'),
  // The key deriver that reads it holds it to its own bounds.
  kdf: z.unknown(),
  salt: Base64Schema,
  iv: Base64Schema,
  ciphertext: Base64Schema,
  tag: Base64Schema
})

export type TextCryptEnvelope = z.infer<typeof TextCryptEnvelopeSchema>
