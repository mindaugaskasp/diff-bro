import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// The launcher's chosen row, handed on to the main window's page as it
// came: one page to another, main reads none of it.
export const openInMainChannel = defineChannel({
  name: 'quicklook:open',
  method: 'quickLookOpen',
  request: z.unknown(),
  response: resultSchema(z.null(), z.never())
})
