import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

const LONGEST_NAME = 64

// The name is one the list gave. It is checked against the shape of a backup
// name in main, so it can never be a path.
export const restoreBackupChannel = defineChannel({
  name: 'backup:restore',
  method: 'restoreBackup',
  request: z.object({ name: z.string().max(LONGEST_NAME) }),
  response: resultSchema(
    z.object({ diffs: z.number().nonnegative(), snippets: z.number().nonnegative() }),
    z.enum(['not-a-backup', 'unreadable', 'write-failed'])
  )
})
