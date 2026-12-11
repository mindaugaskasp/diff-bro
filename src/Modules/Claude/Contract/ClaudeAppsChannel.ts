import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { AppsSchema } from './AppsSchema'

export const claudeAppsChannel = defineChannel({
  name: 'claude:apps',
  method: 'claudeApps',
  request: z.object({}),
  response: resultSchema(AppsSchema, z.never())
})
