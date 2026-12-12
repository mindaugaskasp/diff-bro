import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

export const revealStorageFolderChannel = defineChannel({
  name: 'datadir:reveal',
  method: 'revealStorageFolder',
  request: z.object({}),
  response: resultSchema(z.null(), z.never())
})
