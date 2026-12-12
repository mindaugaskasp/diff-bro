import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { OpenedConflictSchema } from './OpenedConflictSchema'

export const openConflictChannel = defineChannel({
  name: 'merge:open',
  method: 'openConflict',
  request: z.object({ index: z.unknown().optional() }),
  response: resultSchema(OpenedConflictSchema, z.literal('blocked'))
})
