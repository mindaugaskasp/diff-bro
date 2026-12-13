import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

export const logFolderChannel = defineChannel({
  name: 'log:getDir',
  method: 'logFolder',
  request: z.object({}).optional(),
  response: resultSchema(z.object({ dir: z.string(), isDefault: z.boolean() }), z.never())
})
