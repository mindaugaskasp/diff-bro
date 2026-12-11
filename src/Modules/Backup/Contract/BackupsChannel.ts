import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

const LONGEST_NAME = 64
const MOST_BACKUPS = 10_000

export const backupsChannel = defineChannel({
  name: 'backup:list',
  method: 'listBackups',
  request: z.object({}),
  response: resultSchema(
    z
      .array(
        z.object({
          name: z.string().max(LONGEST_NAME),
          at: z.number(),
          bytes: z.number().nonnegative()
        })
      )
      .max(MOST_BACKUPS),
    z.never()
  )
})
