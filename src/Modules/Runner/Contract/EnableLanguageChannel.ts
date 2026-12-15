import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { ChoiceAnswerSchema } from './ChoiceAnswerSchema'
import { ChoiceErrorSchema } from './ChoiceErrorSchema'
import { LanguageSchema } from './LanguageSchema'

// The only channel that turns a language on, and only after main's own warning.
export const enableLanguageChannel = defineChannel({
  name: 'run:enable',
  method: 'enableLanguage',
  request: z.object({ language: LanguageSchema }),
  response: resultSchema(ChoiceAnswerSchema, ChoiceErrorSchema)
})
