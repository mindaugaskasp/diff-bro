import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// Declining is an answer too: it releases the launcher.
export const cancelMergeChannel = defineChannel({
  name: 'merge:cancel',
  method: 'cancelMerge',
  request: z.object({}),
  response: resultSchema(z.null(), z.literal('no-merge'))
})
