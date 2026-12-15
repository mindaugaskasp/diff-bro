import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { STOP_AFTER_MINUTES } from '../Domain/Setting/stopAfterMinutes'
import { ChoiceAnswerSchema } from './ChoiceAnswerSchema'
import { ChoiceErrorSchema } from './ChoiceErrorSchema'
import { LanguageSchema } from './LanguageSchema'

// Whole minutes up to a day; zero is no limit. It never turns a language on.
export const setStopAfterChannel = defineChannel({
  name: 'run:setStopAfter',
  method: 'setStopAfter',
  request: z.object({
    language: LanguageSchema,
    minutes: z.number().int().min(0).max(STOP_AFTER_MINUTES.max)
  }),
  response: resultSchema(ChoiceAnswerSchema, ChoiceErrorSchema)
})
