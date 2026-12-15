import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// Whatever the renderer sends: main's own check of the binding refuses
// anything that is not one, and the binding in force stays.
export const setQuickLookShortcutChannel = defineChannel({
  name: 'quicklook:setShortcut',
  method: 'quickLookSetShortcut',
  request: z.unknown(),
  response: resultSchema(z.null(), z.enum(['invalid', 'unavailable']))
})
