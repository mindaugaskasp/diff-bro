import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { ShimErrorSchema } from './ShimErrorSchema'

// Puts an executable on PATH, so main asks the user first. The renderer names
// no path and no content.
export const installShimChannel = defineChannel({
  name: 'cli:install',
  method: 'installShim',
  request: z.object({}),
  response: resultSchema(z.enum(['installed', 'canceled']), ShimErrorSchema)
})
