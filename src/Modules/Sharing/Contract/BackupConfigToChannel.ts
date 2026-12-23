import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { passphraseField } from './passphraseField'

// The destination is the one `diffbro backup <path>` gave main; a window never names it.
export const backupConfigToChannel = defineChannel({
  name: 'config:backupTo',
  method: 'backupConfigTo',
  request: z.object({
    bundle: z.unknown().optional(),
    passphrase: passphraseField
  }),
  response: resultSchema(z.object({ path: z.string() }), z.string())
})
