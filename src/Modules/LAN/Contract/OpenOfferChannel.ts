import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// The window names what waits by its id, never a file. It is opened once.
export const openOfferChannel = defineChannel({
  name: 'lan:openItem',
  method: 'openOffer',
  request: z.object({ id: z.string() }),
  response: resultSchema(
    z.object({ entry: z.record(z.string(), z.unknown()), from: z.string(), fp: z.string() }),
    z.literal('gone')
  )
})
