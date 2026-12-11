import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// What Claude did, newest first: the tool and the name of what it touched,
// never what was read.
export const claudeActivityChannel = defineChannel({
  name: 'claude:activity',
  method: 'claudeActivity',
  request: z.object({}),
  response: resultSchema(
    z.array(z.object({ when: z.number(), tool: z.string(), touched: z.string().nullable() })),
    z.never()
  )
})
