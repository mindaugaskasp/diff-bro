import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { ChoiceAnswerSchema } from './ChoiceAnswerSchema'
import { ChoiceErrorSchema } from './ChoiceErrorSchema'
import { LanguageSchema } from './LanguageSchema'

// Main shows its own file picker; the window names no path.
export const browseProgramChannel = defineChannel({
  name: 'run:change',
  method: 'browseProgram',
  request: z.object({ language: LanguageSchema }),
  response: resultSchema(ChoiceAnswerSchema, ChoiceErrorSchema)
})
