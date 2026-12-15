import type { PendingNotices } from '../../Application/Ports/PendingNotices'
import { jsonFile } from './jsonFile'
import { REVOKE_TTL_MS } from '../FrameCrypto/revokeTtlMs'

type Fields = Readonly<Record<string, unknown>>

function isLive(notice: unknown, now: number): notice is Fields {
  if (typeof notice !== 'object' || notice === null) return false
  return now - Number(Reflect.get(notice, 'at')) <= REVOKE_TTL_MS
}

// Stop-sharing notices that could not be delivered, by who they are for: one
// each, kept for a week.
export class PendingNoticesGateway implements PendingNotices {
  public constructor(private readonly file: () => string) {}

  public pending(now: number): Record<string, Fields> {
    const kept = jsonFile.parsedAt(this.file())
    const all = typeof kept === 'object' && kept !== null ? Object.entries(kept) : []
    return Object.fromEntries(
      all.filter((entry): entry is [string, Fields] => isLive(entry[1], now))
    )
  }

  public keep(recipient: string, notice: Fields, now: number): void {
    jsonFile.keepAt(this.file(), { ...this.pending(now), [recipient]: notice })
  }

  public take(recipient: string, now: number): Fields | null {
    const all = this.pending(now)
    const notice = all[recipient]
    if (!notice) return null
    const others = Object.entries(all).filter(([heldFor]) => heldFor !== recipient)
    jsonFile.keepAt(this.file(), Object.fromEntries(others))
    return notice
  }
}
