import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

export const startAtLoginChannel = defineChannel({
  name: 'app:startAtLogin',
  method: 'startAtLogin',
  request: z.object({}).optional(),
  response: resultSchema(z.boolean(), z.never())
})
