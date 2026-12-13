import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

const DemoFileSchema = z.object({ name: z.string(), path: z.null(), content: z.string() })

// The tour's sample pair, contents and all; nothing the page sends is read.
export const demoFilesChannel = defineChannel({
  name: 'demo:files',
  method: 'demoFiles',
  request: z.object({}).optional(),
  response: resultSchema(z.array(DemoFileSchema), z.never())
})
