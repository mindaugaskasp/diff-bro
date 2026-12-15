import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { PRUNE_DAYS } from '../Domain/pruneDays'

// Deletes only backups, only in the backup folder, only past the age given,
// and the age must be one the app offers. The renderer cannot name a file.
export const pruneBackupsChannel = defineChannel({
  name: 'backup:prune',
  method: 'pruneBackups',
  request: z.object({ days: z.union([z.literal(PRUNE_DAYS[0]), z.literal(PRUNE_DAYS[1])]) }),
  response: resultSchema(
    z.object({ removed: z.number().nonnegative(), freed: z.number().nonnegative() }),
    z.never()
  )
})
