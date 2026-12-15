import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// Whether this platform can carry a file on the clipboard at all, so the UI
// hides the command and never offers one that does nothing.
export const canCopyAsFileChannel = defineChannel({
  name: 'clipboard:canWriteFile',
  method: 'canCopyAsFile',
  request: z.object({}),
  response: resultSchema(z.boolean(), z.never())
})
