import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// Text is a window's only say: main holds the path from the launch, or
// resolves the open row to one.
export const saveMergeChannel = defineChannel({
  name: 'merge:write',
  method: 'saveMerge',
  request: z.object({ text: z.unknown().optional() }),
  response: resultSchema(z.object({ path: z.string().nullable() }), z.string())
})
