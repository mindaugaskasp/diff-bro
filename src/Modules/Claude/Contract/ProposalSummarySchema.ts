import { z } from '../../../Shared/Kernel/z'

// What a proposal shows before it is opened: never its body.
export const ProposalSummarySchema = z.object({
  id: z.string(),
  kind: z.string(),
  createdAt: z.number(),
  expiresAt: z.number(),
  name: z.string(),
  note: z.string(),
  language: z.string().nullable(),
  tags: z.array(z.string())
})
