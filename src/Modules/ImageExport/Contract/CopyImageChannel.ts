import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// Puts the picture last taken on the clipboard. No picture crosses here.
export const copyImageChannel = defineChannel({
  name: 'image:copy',
  method: 'copyImage',
  request: z.object({}),
  response: resultSchema(z.null(), z.enum(['nothing-captured']))
})
