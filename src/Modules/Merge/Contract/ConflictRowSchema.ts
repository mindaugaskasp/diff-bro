import { z } from '../../../Shared/Kernel/z'

// What a row shows a window: never a path.
export const ConflictRowSchema = z.object({
  name: z.string(),
  dir: z.string(),
  tally: z.number(),
  state: z.enum(['open', 'blocked', 'done'])
})
