import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

export const pointQuickLookChannel = defineChannel({
  name: 'quicklook:pointer',
  method: 'quickLookPointer',
  request: z.object({ isOverCard: z.boolean() }),
  response: resultSchema(z.null(), z.never())
})
