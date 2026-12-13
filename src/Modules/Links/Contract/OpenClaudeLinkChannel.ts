import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// A claude.ai link, opened in the OS's browser once the person confirms. The request
// is whatever the renderer sent: the policy, not the schema, refuses it.
export const openClaudeLinkChannel = defineChannel({
  name: 'link:openClaude',
  method: 'openClaudeLink',
  request: z.unknown(),
  response: resultSchema(z.enum(['opened', 'canceled']), z.literal('not-allowed'))
})
