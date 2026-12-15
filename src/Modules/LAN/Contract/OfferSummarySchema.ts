import { z } from '../../../Shared/Kernel/z'

// What waits from someone, by what it is and who sent it: never its contents.
export const OfferSummarySchema = z.object({
  id: z.string(),
  kind: z.string(),
  name: z.string(),
  from: z.string(),
  fp: z.string(),
  receivedAt: z.number(),
  expiresAt: z.number()
})
