import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { ReadRefusalSchema } from './ReadRefusalSchema'
import { ServedFileSchema } from './ServedFileSchema'

// Files copied in a file manager: the clipboard's text holds only their
// names, so main reads the files themselves, two at most.
export const clipboardFilesChannel = defineChannel({
  name: 'clipboard:readFiles',
  method: 'clipboardFiles',
  request: z.object({}),
  response: resultSchema(z.array(resultSchema(ServedFileSchema, ReadRefusalSchema)), z.string())
})
