import { z } from '../../../Shared/Kernel/z'
import { StatusSchema } from './StatusSchema'

// A cancel is the user's answer, not a failure.
export const ChoiceAnswerSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('canceled') }),
  z.object({
    kind: z.literal('changed'),
    status: StatusSchema,
    notice: z.literal('redetected').optional(),
    problem: z.literal('none-found').optional()
  })
])
