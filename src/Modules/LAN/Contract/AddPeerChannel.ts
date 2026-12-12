import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// The window names someone by fingerprint: where they are is main's to know.
export const addPeerChannel = defineChannel({
  name: 'lan:add',
  method: 'addPeer',
  request: z.object({ fingerprint: z.string() }),
  response: resultSchema(z.object({ id: z.string() }), z.enum(['busy', 'not-reachable']))
})
