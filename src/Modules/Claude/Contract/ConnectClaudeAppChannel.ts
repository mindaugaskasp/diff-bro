import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { AppsSchema } from './AppsSchema'

// The window names a target, never a path or a command. Main asks the user
// before anything outside the app is touched.
export const connectClaudeAppChannel = defineChannel({
  name: 'claude:connectApp',
  method: 'connectClaudeApp',
  request: z.object({ target: z.enum(['code', 'desktop']) }),
  response: resultSchema(
    z.object({ kind: z.enum(['connected', 'canceled']), apps: AppsSchema }),
    z.object({
      code: z.enum(['not-installed', 'cli-failed', 'unreadable-config']),
      apps: AppsSchema
    })
  )
})
