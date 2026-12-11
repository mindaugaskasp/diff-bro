import { z } from '../../../Shared/Kernel/z'

const LONGEST_PATH = 32_768
const LONGEST_NAME = 4096
const LONGEST_LABELS = 100_000

const PathSchema = z.string().max(LONGEST_PATH)

// What a hand-off came to. A path is in the answer once a file exists, so the
// renderer can say where it is; it is never something the renderer supplies.
export const HandoffSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('opened'),
    path: PathSchema,
    name: z.string().max(LONGEST_NAME),
    isCopied: z.boolean(),
    to: z.string().max(LONGEST_LABELS)
  }),
  z.object({ kind: z.literal('cancelled'), path: PathSchema.optional() })
])
