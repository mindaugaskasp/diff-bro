import { z } from '../../../Shared/Kernel/z'

const AppStateSchema = z.object({
  isAvailable: z.boolean(),
  status: z.enum(['absent', 'current', 'stale', 'unknown'])
})

// Null for Claude Desktop where it does not ship.
export const AppsSchema = z.object({ code: AppStateSchema, desktop: AppStateSchema.nullable() })
