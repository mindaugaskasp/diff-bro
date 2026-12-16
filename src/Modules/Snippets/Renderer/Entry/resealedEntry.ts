import { ok } from '../../../../Shared/Kernel/ok'
import type { Result } from '../../../../Shared/Kernel/Result'
import type { Version } from '../../Domain/History/Version'
import type { SnippetEntry } from '../../Domain/Library/SnippetEntry'
import type { Cipher } from '../Library/SnippetDesk'
import type { SnippetStorePorts } from '../Library/SnippetStore'
import { entryBinding } from './entryBinding'

interface Rebinding {
  readonly before: string
  readonly after: string
}

async function resealedVersion(
  ...[cipher, version, { before, after }]: [Cipher, Version, Rebinding]
): Promise<Result<Version | null, string>> {
  const opened = await cipher.open(version, before)
  if (!opened.ok) return opened
  if (opened.value === null) return ok(null)
  const sealed = await cipher.seal(opened.value, after)
  return sealed.ok ? ok({ savedAt: version.savedAt, ...sealed.value }) : sealed
}

// A version that no longer opens under a key that works is left behind.
async function resealedHistory(
  ...[cipher, history, rebinding]: [Cipher, readonly Version[], Rebinding]
): Promise<Result<Version[], string>> {
  const each = await Promise.all(
    history.map(async (version) => resealedVersion(cipher, version, rebinding))
  )
  const kept: Version[] = []
  for (const resealed of each) {
    if (!resealed.ok) return resealed
    if (resealed.value !== null) kept.push(resealed.value)
  }
  return ok(kept)
}

// The content and every version sealed again under the binding that holds the
// secret flag asked for: the fields to keep, or why the key could not be had.
export async function resealedEntry(
  ...[ports, entry, change]: [
    SnippetStorePorts,
    SnippetEntry & { readonly id: string },
    { readonly content: string; readonly isSecret: boolean }
  ]
): Promise<Result<Partial<SnippetEntry>, string>> {
  const { cipher, desk } = ports
  const rebinding = {
    before: entryBinding(desk, entry),
    after: entryBinding(desk, entry, change.isSecret)
  }
  const history = await resealedHistory(cipher, entry.history, rebinding)
  if (!history.ok) return history
  const box = await cipher.seal(change.content, rebinding.after)
  if (!box.ok) return box
  return ok({ binding: 2, ['secret']: change.isSecret, ...box.value, history: history.value })
}
