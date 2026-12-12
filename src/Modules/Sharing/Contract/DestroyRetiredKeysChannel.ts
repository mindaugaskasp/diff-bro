import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// Gives up every unopened diff addressed to those keys, for good.
export const destroyRetiredKeysChannel = defineChannel({
  name: 'share:destroyRetired',
  method: 'destroyRetiredKeys',
  request: z.object({}),
  response: resultSchema(z.object({ destroyed: z.number() }), z.never())
})
