import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { LanStateSchema } from './LanStateSchema'

// Only these four can be changed from a window. Anything else it sends is dropped.
export const updateSharingChannel = defineChannel({
  name: 'lan:update',
  method: 'updateSharing',
  request: z.object({
    isEnabled: z.boolean().optional(),
    isVisible: z.boolean().optional(),
    hasPopups: z.boolean().optional(),
    name: z.string().optional()
  }),
  response: resultSchema(LanStateSchema, z.never())
})
