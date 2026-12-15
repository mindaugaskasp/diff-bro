import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// Only the window that started a run stops it; any other id is ignored.
export const stopRunChannel = defineChannel({
  name: 'run:stop',
  method: 'stopRun',
  request: z.object({ runId: z.string() }),
  response: resultSchema(z.null(), z.never())
})
