import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// Main reads the clipboard and answers only a code-shaped value.
export const pastePairingCodeChannel = defineChannel({
  name: 'lan:pasteCode',
  method: 'pastePairingCode',
  request: z.object({}),
  response: resultSchema(z.object({ code: z.string() }), z.literal('no-code'))
})
