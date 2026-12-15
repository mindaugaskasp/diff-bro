import type { Sealable } from './Sealable'
import { sealedWindow } from '../Expiry/sealedWindow'
import { sendableTags } from './sendableTags'

interface Saved {
  readonly name: string
  readonly createdAt: number
  readonly expiresAt: number | null
  readonly tags?: readonly string[] | null | undefined
}

// A saved diff and its opened content, ready to seal.
export function sealableFromEntry(
  ...[entry, payload, now = Date.now()]: [Saved, unknown, number?]
): Sealable {
  const { createdAt, expiresAt } = sealedWindow(entry, now)
  return {
    name: entry.name,
    createdAt,
    expiresAt,
    snapshot: payload,
    tags: sendableTags(entry.tags)
  }
}
