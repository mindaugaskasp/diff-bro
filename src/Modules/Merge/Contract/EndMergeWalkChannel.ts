import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// Drops main's list, which is what closes the write channels.
export const endMergeWalkChannel = defineChannel({
  name: 'merge:endWalk',
  method: 'endMergeWalk',
  request: z.object({}),
  response: resultSchema(z.null(), z.never())
})
