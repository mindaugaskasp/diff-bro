import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

export const retiredKeyCountChannel = defineChannel({
  name: 'share:retiredCount',
  method: 'retiredKeyCount',
  request: z.object({}),
  response: resultSchema(z.number(), z.never())
})
