import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// Lines [from, to) of one side of an open stream, by its token.
export const streamLinesChannel = defineChannel({
  name: 'stream:lines',
  method: 'streamedLines',
  request: z.object({
    token: z.unknown().optional(),
    side: z.unknown().optional(),
    from: z.unknown().optional(),
    to: z.unknown().optional()
  }),
  response: resultSchema(
    z.array(z.string()),
    z.enum(['no-session', 'bad-args', 'bad-range', 'unreadable'])
  )
})
