import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { ChoiceAnswerSchema } from './ChoiceAnswerSchema'
import { ChoiceErrorSchema } from './ChoiceErrorSchema'
import { LanguageSchema } from './LanguageSchema'

const MAX_PATH_LENGTH = 4096

// A typed path is checked in main and shown in a native dialog before anything runs.
export const useProgramPathChannel = defineChannel({
  name: 'run:usePath',
  method: 'useProgramPath',
  request: z.object({
    language: LanguageSchema,
    path: z
      .string()
      .min(1)
      .max(MAX_PATH_LENGTH)
      .refine((path) => !path.includes('\0'))
  }),
  response: resultSchema(ChoiceAnswerSchema, ChoiceErrorSchema)
})
