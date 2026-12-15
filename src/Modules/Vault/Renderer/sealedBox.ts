import type { Result } from '../../../Shared/Kernel/Result'
import { err } from '../../../Shared/Kernel/err'
import type { VaultClient } from '../Contract/VaultClient'
import type { Box } from '../Domain/Box'

// A request main refuses for its shape is an error like the key's: the diffs
// are kept, and the failure is said.
export async function sealedBox(
  client: VaultClient,
  payload: unknown,
  bound: string
): Promise<Result<Box, string>> {
  try {
    return await client.sealText({ plaintext: JSON.stringify(payload), aad: bound })
  } catch {
    return err('bad-request')
  }
}
