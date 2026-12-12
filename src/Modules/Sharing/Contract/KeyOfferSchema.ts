import { z } from '../../../Shared/Kernel/z'

// A peer's key, read and checked but not stored: the window names it first.
export const KeyOfferSchema = z.object({
  key: z.object({
    format: z.string(),
    sign: z.string(),
    box: z.string(),
    rotation: z.unknown().optional()
  }),
  fingerprint: z.string(),
  defaultLabel: z.string(),
  // The trusted key that signed this one's rotation record. Advisory.
  vouchedBy: z.string().nullable()
})
