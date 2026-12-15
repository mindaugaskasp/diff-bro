import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// Asked in main, of the person, first: it puts two scripts and five settings
// outside the app.
export const registerGitToolChannel = defineChannel({
  name: 'git:register',
  method: 'registerGitTool',
  request: z.object({}),
  response: resultSchema(z.null(), z.string())
})
