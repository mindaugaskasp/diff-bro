import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { OpenedDiffSchema } from './OpenedDiffSchema'
import { RefusalSchema } from './RefusalSchema'

// A dropped file: main refuses a path a window was never handed.
export const importDiffAtChannel = defineChannel({
  name: 'share:importPath',
  method: 'importDiffAt',
  request: z.object({ path: z.unknown().optional() }),
  response: resultSchema(OpenedDiffSchema, RefusalSchema)
})
