import { z } from '../../../Shared/Kernel/z'

// A row opened in the view: its working copy, where it sits, and its sides
// when git can give them.
export const OpenedConflictSchema = z.object({
  fileName: z.string(),
  content: z.string(),
  position: z.number(),
  total: z.number(),
  ours: z.string().optional(),
  theirs: z.string().optional(),
  base: z.string().nullable().optional(),
  oursName: z.string().optional(),
  theirsName: z.string().optional()
})
