import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// Main shows the folder dialog; the renderer never names a path.
export const chooseLogFolderChannel = defineChannel({
  name: 'log:chooseDir',
  method: 'chooseLogFolder',
  request: z.object({}).optional(),
  response: resultSchema(z.object({ dir: z.string() }), z.literal('canceled'))
})
