import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { KeyOfferSchema } from './KeyOfferSchema'

// Reads a peer's key and offers it: nothing is stored until it is named.
export const pickKeyFileChannel = defineChannel({
  name: 'share:addTrustedKey',
  method: 'pickKeyFile',
  request: z.object({}),
  response: resultSchema(KeyOfferSchema, z.string())
})
