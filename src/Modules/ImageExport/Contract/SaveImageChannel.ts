import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// Saves the picture last taken where the person says. A window names the
// file and never its folder or its extension.
export const saveImageChannel = defineChannel({
  name: 'image:save',
  method: 'saveImage',
  request: z.object({ name: z.unknown().optional() }),
  response: resultSchema(z.object({ path: z.string() }), z.enum(['nothing-captured', 'cancelled']))
})
