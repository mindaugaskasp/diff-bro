import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// What is sent is judged in main, part by part: who it is for must already be
// trusted, and a snippet goes by its id so its secrecy can be checked.
export const sendToPeersChannel = defineChannel({
  name: 'lan:send',
  method: 'sendToPeers',
  request: z.object({
    fps: z.unknown().optional(),
    snippet: z.unknown().optional(),
    diff: z.unknown().optional()
  }),
  response: resultSchema(
    z.object({
      sent: z.array(z.string()),
      failed: z.array(z.object({ name: z.string(), reason: z.string().optional() }))
    }),
    z.enum(['secret', 'bad-request', 'unknown-recipient', 'too-large'])
  )
})
