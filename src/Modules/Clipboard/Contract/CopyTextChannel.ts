import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { COPY_LIMITS } from '../Domain/copyLimits'

// The renderer's navigator.clipboard is denied, so text reaches the clipboard
// through main. The cap is in bytes; a string longer than that in characters is
// already past it, and the route counts the rest.
export const copyTextChannel = defineChannel({
  name: 'clipboard:write',
  method: 'copyText',
  request: z.object({ text: z.string().max(COPY_LIMITS.textBytes) }),
  response: resultSchema(z.null(), z.literal('too-large'))
})
