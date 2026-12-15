import type { Result } from '../../../Shared/Kernel/Result'
import { err } from '../../../Shared/Kernel/err'
import type { VaultClient } from '../Contract/VaultClient'
import { diffBinding } from '../Domain/diffBinding'
import type { SavedDiff } from '../Domain/SavedDiff'

// The diff's text, null when it does not open under the key, or why the key
// or the request failed.
export async function openedText(
  client: VaultClient,
  diff: SavedDiff
): Promise<Result<string | null, string>> {
  const bound = diffBinding(diff.id, diff.createdAt, diff.expiresAt, diff.from)
  try {
    return await client.openText({ box: { iv: diff.iv, ['data']: diff.data }, aad: bound })
  } catch {
    return err('bad-request')
  }
}
