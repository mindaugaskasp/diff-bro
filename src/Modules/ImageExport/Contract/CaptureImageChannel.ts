import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { ShownPictureSchema } from './ShownPictureSchema'

// One shot of an area of the asking window's own page, finished at once.
export const captureImageChannel = defineChannel({
  name: 'image:capture',
  method: 'captureImage',
  request: z.object({ rect: z.unknown().optional() }),
  response: resultSchema(ShownPictureSchema, z.enum(['no-window', 'bad-rect', 'empty']))
})
