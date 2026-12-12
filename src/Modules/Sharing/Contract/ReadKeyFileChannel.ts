import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { KeyOfferSchema } from './KeyOfferSchema'

export const readKeyFileChannel = defineChannel({
  name: 'share:readKeyFile',
  method: 'readKeyFile',
  request: z.object({ path: z.unknown().optional() }),
  response: resultSchema(KeyOfferSchema, z.string())
})
