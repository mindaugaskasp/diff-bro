import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// Main shows the picker: the window never names the folder.
export const chooseStorageFolderChannel = defineChannel({
  name: 'datadir:choose',
  method: 'chooseStorageFolder',
  request: z.object({}),
  response: resultSchema(z.object({ dir: z.string() }), z.literal('cancelled'))
})
