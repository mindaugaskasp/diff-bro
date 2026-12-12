import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

export const gitToolStatusChannel = defineChannel({
  name: 'git:toolStatus',
  method: 'gitToolStatus',
  request: z.object({}),
  response: resultSchema(
    z.object({ isAvailable: z.boolean(), isRegistered: z.boolean(), target: z.string() }),
    z.never()
  )
})
