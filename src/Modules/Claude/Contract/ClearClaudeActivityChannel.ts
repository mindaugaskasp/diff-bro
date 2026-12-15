import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

export const clearClaudeActivityChannel = defineChannel({
  name: 'claude:clearActivity',
  method: 'clearClaudeActivity',
  request: z.object({}),
  response: resultSchema(z.null(), z.never())
})
