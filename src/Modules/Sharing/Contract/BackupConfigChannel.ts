import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// The identity and the trust store are read in main, never taken from a window.
export const backupConfigChannel = defineChannel({
  name: 'config:backup',
  method: 'backupConfig',
  request: z.object({ bundle: z.unknown().optional(), passphrase: z.unknown().optional() }),
  response: resultSchema(z.object({ path: z.string() }), z.string())
})
