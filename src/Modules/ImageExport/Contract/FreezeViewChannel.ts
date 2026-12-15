import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// A still picture of the window over it while the camera walks the view.
export const freezeViewChannel = defineChannel({
  name: 'image:freeze',
  method: 'freezeView',
  request: z.object({}),
  response: resultSchema(z.null(), z.enum(['no-window']))
})
