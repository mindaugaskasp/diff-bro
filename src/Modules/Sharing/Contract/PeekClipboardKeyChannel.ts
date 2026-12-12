import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { KeyOfferSchema } from './KeyOfferSchema'

// Main reads the clipboard: a window never supplies the text.
export const peekClipboardKeyChannel = defineChannel({
  name: 'share:peekClipboardKey',
  method: 'peekClipboardKey',
  request: z.object({}),
  response: resultSchema(KeyOfferSchema, z.string())
})
