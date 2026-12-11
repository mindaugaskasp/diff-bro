import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { DigestsSchema } from './DigestsSchema'

const LONGEST_NAME = 4096
const LONGEST_MESSAGE = 4096

const HashedFileSchema = z.object({
  name: z.string().max(LONGEST_NAME),
  size: z.number().nonnegative(),
  digests: DigestsSchema
})

// The request names no path: main shows the picker, so this cannot be turned
// into a read of a file its caller chose. A null answer is a cancelled picker;
// the error is the file system's own message for a file that could not be read.
export const hashFileChannel = defineChannel({
  name: 'hash:file',
  method: 'hashFile',
  request: z.object({}),
  response: resultSchema(HashedFileSchema.nullable(), z.string().max(LONGEST_MESSAGE))
})
