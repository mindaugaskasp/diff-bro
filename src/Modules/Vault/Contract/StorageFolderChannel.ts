import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

export const storageFolderChannel = defineChannel({
  name: 'datadir:get',
  method: 'storageFolder',
  request: z.object({}),
  response: resultSchema(z.object({ dir: z.string(), isDefault: z.boolean() }), z.never())
})
