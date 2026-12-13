import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// Whether this platform keeps the app in a tray, so Settings hides the
// switches rather than offer two that do nothing.
export const traySupportedChannel = defineChannel({
  name: 'tray:supported',
  method: 'traySupported',
  request: z.object({}).optional(),
  response: resultSchema(z.boolean(), z.never())
})
