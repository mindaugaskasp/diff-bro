import { z } from '../../../Shared/Kernel/z'

export const ChoiceErrorSchema = z.enum([
  'bad-request',
  'not-enabled',
  'not-that-language',
  'not-absolute',
  'not-a-program'
])
