import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// One strip of a tall picture; the first starts the picture afresh.
export const appendImageSliceChannel = defineChannel({
  name: 'image:appendSlice',
  method: 'appendImageSlice',
  request: z.object({ rect: z.unknown().optional(), isFirst: z.unknown().optional() }),
  response: resultSchema(z.null(), z.enum(['no-window', 'bad-rect']))
})
