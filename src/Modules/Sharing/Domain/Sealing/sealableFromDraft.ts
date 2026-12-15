import { keepSpan } from '../Expiry/keepSpan'
import type { Sealable } from './Sealable'
import { sealedWindow } from '../Expiry/sealedWindow'
import { sendableTags } from './sendableTags'

interface Draft {
  readonly name: string
  // Null keeps the diff until it is deleted.
  readonly ttlHours: number | null | undefined
  readonly snapshot: unknown
  readonly tags?: readonly string[] | null | undefined
}

// The diff on screen, which has no saved entry yet. Its snapshot is live
// state, and a channel refuses a proxy, so it leaves as a plain copy.
export function sealableFromDraft(draft: Draft, now: number = Date.now()): Sealable {
  const keptUntil = draft.ttlHours === null ? null : now + keepSpan(draft.ttlHours)
  const { expiresAt } = sealedWindow({ createdAt: now, expiresAt: keptUntil }, now)
  const snapshot: unknown = JSON.parse(JSON.stringify(draft.snapshot ?? null))
  return { name: draft.name, createdAt: now, expiresAt, snapshot, tags: sendableTags(draft.tags) }
}
