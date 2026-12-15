import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { ReadRefusalSchema } from './ReadRefusalSchema'
import { ServedFileSchema } from './ServedFileSchema'

// The open dialog, then the read. The side only words the dialog's title.
export const pickFileChannel = defineChannel({
  name: 'file:open',
  method: 'pickComparedFile',
  request: z.object({ side: z.unknown().optional() }),
  response: resultSchema(ServedFileSchema, ReadRefusalSchema)
})
