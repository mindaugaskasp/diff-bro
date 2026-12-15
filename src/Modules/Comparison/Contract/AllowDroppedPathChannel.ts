import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// Called by the preload alone, with a path it resolved from a real drop, so
// a path a window invents never becomes readable.
export const allowDroppedPathChannel = defineChannel({
  name: 'file:allowDropPath',
  method: 'allowDroppedPath',
  request: z.object({ path: z.unknown().optional() }),
  response: resultSchema(z.null(), z.string())
})
