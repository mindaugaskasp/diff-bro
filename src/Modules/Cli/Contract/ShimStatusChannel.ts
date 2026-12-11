import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

export const shimStatusChannel = defineChannel({
  name: 'cli:status',
  method: 'shimStatus',
  request: z.object({}),
  response: resultSchema(
    z.object({
      isInstalled: z.boolean(),
      target: z.string(),
      isOnPath: z.boolean(),
      isStale: z.boolean()
    }),
    z.never()
  )
})
