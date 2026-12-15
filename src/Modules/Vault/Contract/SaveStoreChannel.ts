import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { STORE_NAMES } from '../Domain/storeNames'

// The name becomes a path, so only a store's own name is taken.
export const saveStoreChannel = defineChannel({
  name: 'store:save',
  method: 'saveStore',
  request: z.object({ name: z.enum(STORE_NAMES), contents: z.string() }),
  response: resultSchema(z.null(), z.never())
})
