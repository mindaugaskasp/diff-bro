import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// An id that is not one removes nothing.
export const declineOfferChannel = defineChannel({
  name: 'lan:declineItem',
  method: 'declineOffer',
  request: z.object({ id: z.unknown() }),
  response: resultSchema(z.null(), z.never())
})
