import { z } from '../../../Shared/Kernel/z'

const LONGEST_PATH = 32_768
const LONGEST_NAME = 4096
const LONGEST_CODE = 64
const MOST_RECIPIENTS = 1000

const NameSchema = z.string().max(LONGEST_NAME)

// Why a hand-off did not open a draft, and what is left on disk from it.
export const HandoffRefusalSchema = z.object({
  code: z.string().max(LONGEST_CODE),
  path: z.string().max(LONGEST_PATH).optional(),
  name: NameSchema.optional(),
  isCopied: z.boolean().optional(),
  who: z.array(NameSchema).max(MOST_RECIPIENTS).optional()
})
