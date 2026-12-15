import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// A URL snippet's link, opened in the OS's browser once the person confirms. The request
// is whatever the renderer sent: the policy, not the schema, refuses it.
export const openLinkChannel = defineChannel({
  name: 'link:open',
  method: 'openLink',
  request: z.unknown(),
  response: resultSchema(z.enum(['opened', 'canceled']), z.literal('not-allowed'))
})
