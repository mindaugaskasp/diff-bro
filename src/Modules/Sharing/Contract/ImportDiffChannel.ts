import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { OpenedDiffSchema } from './OpenedDiffSchema'
import { RefusalSchema } from './RefusalSchema'

export const importDiffChannel = defineChannel({
  name: 'share:import',
  method: 'importDiff',
  request: z.object({}),
  response: resultSchema(OpenedDiffSchema, RefusalSchema)
})
