import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { ChoiceAnswerSchema } from './ChoiceAnswerSchema'
import { ChoiceErrorSchema } from './ChoiceErrorSchema'
import { LanguageSchema } from './LanguageSchema'

// A program is named by its row in what main found, never by a path.
export const chooseProgramChannel = defineChannel({
  name: 'run:choose',
  method: 'chooseProgram',
  request: z.object({ language: LanguageSchema, index: z.number().int().nonnegative() }),
  response: resultSchema(ChoiceAnswerSchema, ChoiceErrorSchema)
})
