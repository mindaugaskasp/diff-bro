import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { ChoiceAnswerSchema } from './ChoiceAnswerSchema'
import { ChoiceErrorSchema } from './ChoiceErrorSchema'
import { LanguageSchema } from './LanguageSchema'

// Refused until the language is on: every program found is run with --version.
export const findProgramsChannel = defineChannel({
  name: 'run:findAgain',
  method: 'findPrograms',
  request: z.object({ language: LanguageSchema }),
  response: resultSchema(ChoiceAnswerSchema, ChoiceErrorSchema)
})
