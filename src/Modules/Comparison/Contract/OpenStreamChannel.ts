import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// Indexes both sides and aligns them. Both paths must already be readable:
// this adds no new way to name a file. The answer holds a token and no path.
export const openStreamChannel = defineChannel({
  name: 'stream:open',
  method: 'openStream',
  request: z.object({ leftPath: z.unknown().optional(), rightPath: z.unknown().optional() }),
  response: resultSchema(
    z.object({
      token: z.string(),
      // Five numbers a run: same or not, then start and count on each side.
      runs: z.instanceof(Int32Array),
      additions: z.number(),
      deletions: z.number(),
      isApproximate: z.boolean(),
      leftLines: z.number(),
      rightLines: z.number(),
      isTruncated: z.boolean(),
      maxLines: z.number()
    }),
    z.enum(['not-permitted', 'unreadable'])
  )
})
