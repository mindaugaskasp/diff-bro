import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { LanStateSchema } from './LanStateSchema'

// A length that is not one of the choices changes nothing.
export const silenceSharingChannel = defineChannel({
  name: 'lan:silence',
  method: 'silenceSharing',
  request: z.object({ choice: z.union([z.number(), z.string()]) }),
  response: resultSchema(LanStateSchema, z.never())
})
