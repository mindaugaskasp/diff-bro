import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

export const thawViewChannel = defineChannel({
  name: 'image:thaw',
  method: 'thawView',
  request: z.object({}),
  response: resultSchema(z.null(), z.enum(['no-window']))
})
