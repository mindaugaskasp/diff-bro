import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// So everything is read again from where the files now are.
export const relaunchAppChannel = defineChannel({
  name: 'app:relaunch',
  method: 'relaunchApp',
  request: z.object({}),
  response: resultSchema(z.null(), z.never())
})
