import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// Main resolves the recipients from the trust store; a window names only fingerprints.
export const exportDiffChannel = defineChannel({
  name: 'share:export',
  method: 'exportDiff',
  request: z.object({ entry: z.unknown().optional(), fingerprints: z.unknown().optional() }),
  response: resultSchema(z.object({ path: z.string(), to: z.string() }), z.string())
})
