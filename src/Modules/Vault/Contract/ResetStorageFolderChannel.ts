import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

export const resetStorageFolderChannel = defineChannel({
  name: 'datadir:reset',
  method: 'resetStorageFolder',
  request: z.object({}),
  response: resultSchema(z.object({ dir: z.string() }), z.literal('cancelled'))
})
