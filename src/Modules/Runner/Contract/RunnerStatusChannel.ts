import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { StatusSchema } from './StatusSchema'

export const runnerStatusChannel = defineChannel({
  name: 'run:status',
  method: 'runnerStatus',
  request: z.object({}),
  response: resultSchema(StatusSchema, z.never())
})
