import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

const MOST_PATH_CHARS = 32_767

// One open dialog for both sides. It answers the paths main now lets the
// window read, two at most; each is then read like a dropped file.
export const pickPairChannel = defineChannel({
  name: 'file:openPair',
  method: 'pickComparedPair',
  request: z.object({}),
  response: resultSchema(z.array(z.string().max(MOST_PATH_CHARS)).max(2), z.string())
})
