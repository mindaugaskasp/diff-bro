import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// What is handed back is the window's to apply; the rest was written in main.
export const restoreConfigChannel = defineChannel({
  name: 'config:restore',
  method: 'restoreConfig',
  request: z.object({ passphrase: z.unknown().optional() }),
  response: resultSchema(
    z.object({
      snippets: z.unknown(),
      settings: z.unknown(),
      vault: z.unknown(),
      session: z.string().nullable()
    }),
    z.string()
  )
})
