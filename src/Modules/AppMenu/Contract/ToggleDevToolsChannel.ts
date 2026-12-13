import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// The asking page's own DevTools, in a dev run only.
export const toggleDevToolsChannel = defineChannel({
  name: 'app:toggleDevTools',
  method: 'toggleDevTools',
  request: z.object({}).optional(),
  response: resultSchema(z.null(), z.never())
})
