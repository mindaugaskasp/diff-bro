import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

export const resetLogFolderChannel = defineChannel({
  name: 'log:resetDir',
  method: 'resetLogFolder',
  request: z.object({}).optional(),
  response: resultSchema(z.object({ dir: z.string() }), z.never())
})
