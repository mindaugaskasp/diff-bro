import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { ChoiceAnswerSchema } from './ChoiceAnswerSchema'
import { ChoiceErrorSchema } from './ChoiceErrorSchema'
import { LanguageSchema } from './LanguageSchema'

export const disableLanguageChannel = defineChannel({
  name: 'run:disable',
  method: 'disableLanguage',
  request: z.object({ language: LanguageSchema }),
  response: resultSchema(ChoiceAnswerSchema, ChoiceErrorSchema)
})
