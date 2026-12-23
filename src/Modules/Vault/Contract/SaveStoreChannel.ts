import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { MAX_REQUEST_TEXT_CHARS } from '../../../Shared/Kernel/maxRequestTextChars'
import { storeCharLimit } from '../Domain/storeCharLimit'
import { STORE_NAMES } from '../Domain/storeNames'

// The name becomes a path, so only a store's own name is taken, and no
// longer than that store may be.
export const saveStoreChannel = defineChannel({
  name: 'store:save',
  method: 'saveStore',
  request: z
    .object({ name: z.enum(STORE_NAMES), contents: z.string().max(MAX_REQUEST_TEXT_CHARS) })
    .refine(({ name, contents }) => contents.length <= storeCharLimit(name)),
  response: resultSchema(z.null(), z.never())
})
