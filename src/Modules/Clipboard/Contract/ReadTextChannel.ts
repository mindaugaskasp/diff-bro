import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { COPY_LIMITS } from '../Domain/copyLimits'

export const readTextChannel = defineChannel({
  name: 'clipboard:read',
  method: 'readText',
  request: z.object({}),
  response: resultSchema(z.string().max(COPY_LIMITS.textBytes), z.never())
})
