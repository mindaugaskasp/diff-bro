import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { ShimErrorSchema } from './ShimErrorSchema'

export const removeShimChannel = defineChannel({
  name: 'cli:remove',
  method: 'removeShim',
  request: z.object({}),
  response: resultSchema(z.null(), ShimErrorSchema)
})
