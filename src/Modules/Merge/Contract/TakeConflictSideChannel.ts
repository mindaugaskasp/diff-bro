import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// Answers a whole file from one side of the index. A row is named by its
// index, which main resolves to a file.
export const takeConflictSideChannel = defineChannel({
  name: 'merge:take',
  method: 'takeConflictSide',
  request: z.object({ index: z.unknown().optional(), side: z.unknown().optional() }),
  response: resultSchema(z.object({ isCurrent: z.boolean() }), z.string())
})
