import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

export const ownKeyLabelChannel = defineChannel({
  name: 'share:myLabel',
  method: 'ownKeyLabel',
  request: z.object({}),
  response: resultSchema(z.string(), z.never())
})
