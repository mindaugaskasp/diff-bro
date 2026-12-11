import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { COPY_LIMITS } from '../Domain/copyLimits'
import { COPY_FILE_ERRORS } from './copyFileErrors'

const LONGEST_NAME = 4096

// The request carries bytes and a display name, never a path: nothing here can
// put an existing file on the clipboard, read one back, or learn where a staged
// one lives. The answer names the staged file and nothing more.
export const copyAsFileChannel = defineChannel({
  name: 'clipboard:writeFile',
  method: 'copyAsFile',
  request: z.object({
    name: z
      .string()
      .max(LONGEST_NAME)
      .refine((name) => name.trim() !== ''),
    content: z.union([z.string().max(COPY_LIMITS.fileBytes), z.instanceof(Uint8Array)])
  }),
  response: resultSchema(z.object({ name: z.string().max(LONGEST_NAME) }), z.enum(COPY_FILE_ERRORS))
})
