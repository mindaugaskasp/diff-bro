import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { isTextWithin } from '../../../Shared/Kernel/isTextWithin'
import { MAX_REQUEST_TEXT_CHARS } from '../../../Shared/Kernel/maxRequestTextChars'
import { z } from '../../../Shared/Kernel/z'

const MAX_NAME_CHARS = 1024
const MAX_FORMAT_CHARS = 64

// What is no text is the service's to answer as bad-args; text is capped here.
const textWithin = (most: number): z.ZodType =>
  z.unknown().refine((given) => isTextWithin(given, most))

// A window names a format and a display name; main decides the extension
// and asks the person where the file goes.
export const exportTextChannel = defineChannel({
  name: 'diff:exportFile',
  method: 'exportText',
  request: z.object({
    text: textWithin(MAX_REQUEST_TEXT_CHARS).optional(),
    name: textWithin(MAX_NAME_CHARS).optional(),
    format: textWithin(MAX_FORMAT_CHARS).optional()
  }),
  response: resultSchema(
    z.object({ path: z.string() }),
    z.enum(['bad-args', 'cancelled', 'not-written'])
  )
})
