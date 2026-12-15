import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { ConnectionStateSchema } from './ConnectionStateSchema'

export const claudeConnectionChannel = defineChannel({
  name: 'claude:connection',
  method: 'claudeConnection',
  request: z.object({}),
  response: resultSchema(ConnectionStateSchema, z.never())
})
