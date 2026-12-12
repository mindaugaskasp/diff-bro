import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

export const unregisterGitToolChannel = defineChannel({
  name: 'git:unregister',
  method: 'unregisterGitTool',
  request: z.object({}),
  response: resultSchema(z.null(), z.string())
})
