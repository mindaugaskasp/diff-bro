import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { z } from '../../../Shared/Kernel/z'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { HandoffRefusalSchema } from './HandoffRefusalSchema'
import { HandoffSchema } from './HandoffSchema'

const LONGEST_FINGERPRINT = 256
const MOST_RECIPIENTS = 1000
const LONGEST_TEMPLATE = 10_000
const LONGEST_NOTE = 100_000

// Fingerprints and text in, a description of what happened out. No address, no
// path and no URL crosses here: main resolves the addresses from the trust
// store and builds the mailto: itself. The entry is the saved diff to seal; the
// sealer validates it.
export const mailHandoffChannel = defineChannel({
  name: 'mail:handoff',
  method: 'mailHandoff',
  request: z.object({
    entry: z.looseObject({}),
    recipientFps: z.array(z.string().max(LONGEST_FINGERPRINT)).max(MOST_RECIPIENTS),
    subjectTemplate: z.string().max(LONGEST_TEMPLATE).optional(),
    note: z.string().max(LONGEST_NOTE).optional(),
    shouldReveal: z.boolean().optional()
  }),
  response: resultSchema(HandoffSchema, HandoffRefusalSchema)
})
