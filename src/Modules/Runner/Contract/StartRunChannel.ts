import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { MAX_CODE_CHARS } from '../Domain/Invocation/maxCodeChars'
import { LanguageSchema } from './LanguageSchema'

// A language and code, never a path, an argument or a command. Main looks the
// snippet up by its id, so the window cannot say a secret one is not secret.
export const startRunChannel = defineChannel({
  name: 'run:start',
  method: 'startRun',
  request: z.object({
    key: z.string().optional(),
    language: LanguageSchema,
    code: z.string().max(MAX_CODE_CHARS),
    snippetId: z.string().nullish()
  }),
  response: resultSchema(
    z.discriminatedUnion('kind', [
      z.object({ kind: z.literal('canceled') }),
      z.object({
        kind: z.literal('started'),
        runId: z.string(),
        version: z.string().nullable(),
        stopAfterMinutes: z.number()
      })
    ]),
    z.object({
      code: z.enum(['not-enabled', 'secret', 'bad-command']),
      message: z.string().optional()
    })
  )
})
