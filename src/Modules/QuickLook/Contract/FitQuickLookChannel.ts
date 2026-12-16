import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

const SIDE = z.number().int().min(1).max(8192)

export const fitQuickLookChannel = defineChannel({
  name: 'quicklook:fit',
  method: 'quickLookFit',
  request: z.object({ width: SIDE, height: SIDE }),
  response: resultSchema(z.null(), z.never())
})
