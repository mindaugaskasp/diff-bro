import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { LanStateSchema } from './LanStateSchema'

export const sharingStateChannel = defineChannel({
  name: 'lan:state',
  method: 'sharingState',
  request: z.object({}),
  response: resultSchema(LanStateSchema, z.never())
})
