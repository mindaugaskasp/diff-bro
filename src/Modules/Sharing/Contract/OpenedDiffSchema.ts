import { z } from '../../../Shared/Kernel/z'

// The diff, who sent it by this machine's own name for them, and their key.
export const OpenedDiffSchema = z.object({
  entry: z.unknown(),
  from: z.string(),
  signer: z.string()
})
