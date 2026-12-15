import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { ConnectionStateSchema } from './ConnectionStateSchema'

// The grant is signed under the vault key in main. A scope the window names
// that is not one, or is not a literal true, is dropped there.
export const setClaudeConnectionChannel = defineChannel({
  name: 'claude:setConnection',
  method: 'setClaudeConnection',
  request: z.object({ isEnabled: z.boolean(), scopes: z.record(z.string(), z.unknown()) }),
  response: resultSchema(ConnectionStateSchema, z.literal('vault-key-unavailable'))
})
