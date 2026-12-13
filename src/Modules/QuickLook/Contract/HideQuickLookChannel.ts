import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

export const hideQuickLookChannel = defineChannel({
  name: 'quicklook:hide',
  method: 'quickLookHide',
  request: z.object({}).optional(),
  response: resultSchema(z.null(), z.never())
})
