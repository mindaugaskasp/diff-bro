import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// Lets go of the picture last taken, and of any strips.
export const forgetImageChannel = defineChannel({
  name: 'image:forget',
  method: 'forgetImage',
  request: z.object({}),
  response: resultSchema(z.null(), z.string())
})
