import { z } from '../../../Shared/Kernel/z'

// Why a file was not served, and what is known of it.
export const ReadRefusalSchema = z.object({
  code: z.enum(['not-permitted', 'unreadable', 'binary', 'xlsx']),
  name: z.string().optional(),
  path: z.string().optional(),
  message: z.string().optional()
})
