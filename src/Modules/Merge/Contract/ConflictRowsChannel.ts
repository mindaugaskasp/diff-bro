import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { ConflictRowSchema } from './ConflictRowSchema'

// The files git still calls conflicted. A row carries no path.
export const conflictRowsChannel = defineChannel({
  name: 'merge:list',
  method: 'conflictRows',
  request: z.object({}),
  response: resultSchema(z.array(ConflictRowSchema), z.never())
})
