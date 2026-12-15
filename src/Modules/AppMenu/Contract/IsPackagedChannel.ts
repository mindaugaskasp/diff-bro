import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// So the in-app menu hides what only a dev run offers.
export const isPackagedChannel = defineChannel({
  name: 'app:isPackaged',
  method: 'isPackaged',
  request: z.object({}).optional(),
  response: resultSchema(z.boolean(), z.never())
})
