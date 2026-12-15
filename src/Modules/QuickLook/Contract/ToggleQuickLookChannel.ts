import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

export const toggleQuickLookChannel = defineChannel({
  name: 'quicklook:toggle',
  method: 'quickLookToggle',
  request: z.object({}).optional(),
  response: resultSchema(z.null(), z.never())
})
