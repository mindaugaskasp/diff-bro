import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// A window names no path: main asks the person where the file goes.
export const exportSnippetsChannel = defineChannel({
  name: 'snippets:export',
  method: 'exportSnippets',
  request: z.object({
    bundle: z.unknown().optional(),
    passphrase: z.unknown().optional(),
    defaultName: z.unknown().optional()
  }),
  response: resultSchema(z.object({ path: z.string() }), z.string())
})
