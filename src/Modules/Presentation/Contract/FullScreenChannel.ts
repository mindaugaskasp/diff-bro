import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// Presentation mode asks; window:fullscreen, which main pushes on enter and
// leave, reports. Only a boolean sets, so the renderer can read the state
// Escape restores to.
export const fullScreenChannel = defineChannel({
  name: 'window:fullscreen-state',
  method: 'fullScreen',
  request: z.unknown(),
  response: resultSchema(z.boolean(), z.never())
})
