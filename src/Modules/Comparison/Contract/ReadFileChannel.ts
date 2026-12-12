import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { ReadRefusalSchema } from './ReadRefusalSchema'
import { ServedFileSchema } from './ServedFileSchema'

// Reads a path the person chose: a drop, or a quiet re-read on focus. A
// path nothing vouched for is refused, whatever a window says of it.
export const readFileChannel = defineChannel({
  name: 'file:read',
  method: 'readComparedFile',
  request: z.object({ path: z.unknown().optional(), isQuiet: z.unknown().optional() }),
  response: resultSchema(ServedFileSchema, ReadRefusalSchema)
})
