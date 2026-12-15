import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// Whatever the page sends: only a string title is read, and main anonymises
// it. The address is main's own; no URL crosses here.
export const reportIssueChannel = defineChannel({
  name: 'app:reportIssue',
  method: 'reportIssue',
  request: z.unknown(),
  response: resultSchema(z.enum(['opened', 'canceled']), z.never())
})
