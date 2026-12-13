import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { ShownPictureSchema } from './ShownPictureSchema'

// Joins the strips taken so far into one picture.
export const stitchImageChannel = defineChannel({
  name: 'image:stitch',
  method: 'stitchImage',
  request: z.object({}),
  response: resultSchema(ShownPictureSchema, z.enum(['no-window', 'empty']))
})
