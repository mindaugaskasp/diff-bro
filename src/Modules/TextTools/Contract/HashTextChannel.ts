import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { DigestsSchema } from './DigestsSchema'

const MEBIBYTE = 1024 * 1024
const LONGEST_TEXT = 16 * MEBIBYTE

export const hashTextChannel = defineChannel({
  name: 'hash:text',
  method: 'hashText',
  request: z.object({ text: z.string().max(LONGEST_TEXT) }),
  response: resultSchema(DigestsSchema, z.never())
})
