import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { z } from '../../../Shared/Kernel/z'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { HandoffRefusalSchema } from './HandoffRefusalSchema'
import { HandoffSchema } from './HandoffSchema'

const LONGEST_LABEL = 1000

// The public key of this machine, by an optional label. Its draft is unaddressed.
export const keyHandoffChannel = defineChannel({
  name: 'mail:keyHandoff',
  method: 'emailKey',
  request: z.object({
    label: z.string().max(LONGEST_LABEL).optional(),
    shouldReveal: z.boolean().optional()
  }),
  response: resultSchema(HandoffSchema, HandoffRefusalSchema)
})
