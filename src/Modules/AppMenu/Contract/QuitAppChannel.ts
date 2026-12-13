import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// Quits outright: closing the window only hides it, to the tray or the Dock.
export const quitAppChannel = defineChannel({
  name: 'app:quit',
  method: 'quit',
  request: z.object({}).optional(),
  response: resultSchema(z.null(), z.never())
})
