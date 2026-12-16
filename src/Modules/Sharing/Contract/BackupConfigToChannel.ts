import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// The destination is the one `diffbro backup <path>` gave main; a window never names it.
export const backupConfigToChannel = defineChannel({
  name: 'config:backupTo',
  method: 'backupConfigTo',
  request: z.object({
    bundle: z.unknown().optional(),
    passphrase: z.unknown().optional()
  }),
  response: resultSchema(z.object({ path: z.string() }), z.string())
})
