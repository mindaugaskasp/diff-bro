import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// The signer is a trusted key's fingerprint, resolved in main by the key
// that signed, or null for a stranger.
export const importSnippetsChannel = defineChannel({
  name: 'snippets:import',
  method: 'importSnippets',
  request: z.object({ passphrase: z.unknown().optional() }),
  response: resultSchema(
    z.object({ bundle: z.unknown(), signer: z.string().nullable() }),
    z.string()
  )
})
