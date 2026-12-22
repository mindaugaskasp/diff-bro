import type { Endpoint } from './Endpoint'
import type { PeerRow } from './PeerRow'
import type { Sighting } from './Sighting'
interface Entry extends PeerRow, Endpoint {
  readonly expiresAt: number
}

const MAX_PEERS = 256
const MAX_PER_ADDRESS = 16
const TTL_CAP_SECONDS = 120

function isSameEntry(known: Entry | undefined, next: Entry): boolean {
  if (!known) return false
  const isSameWho = known.name === next.name && known.version === next.version
  return isSameWho && known.address === next.address && known.port === next.port
}

// Anyone can announce someone else's fingerprint.
function isHeldElsewhere(known: Entry | undefined, seen: Sighting, now: number): boolean {
  return known !== undefined && known.expiresAt > now && known.address !== seen.address
}

function entryOf(seen: Sighting, now: number): Entry {
  const expiresAt = now + Math.min(seen.ttl, TTL_CAP_SECONDS) * 1000
  const { name, port, address, version } = seen
  return { fp: seen.fp, name, port, address, version, expiresAt }
}

// The peers seen on the network. Announcements are unauthenticated, so the
// table is capped, and a live peer keeps the address it was first seen at.
export class PeerTable {
  private readonly peers = new Map<string, Entry>()

  public constructor(private readonly self: string | null = null) {}

  // Whether what is listed changed.
  public noteSighting(seen: Sighting, now: number): 'changed' | 'unchanged' {
    const known = this.peers.get(seen.fp)
    if (seen.fp === this.self || isHeldElsewhere(known, seen, now)) return 'unchanged'
    if (seen.ttl === 0) return this.peers.delete(seen.fp) ? 'changed' : 'unchanged'
    return this.keep(known, entryOf(seen, now))
  }

  // How many peers were forgotten because their announcements ran out.
  public forgetExpired(now: number): number {
    const expired = [...this.peers.values()].filter((peer) => peer.expiresAt <= now)
    for (const peer of expired) this.peers.delete(peer.fp)
    return expired.length
  }

  public rows(): PeerRow[] {
    return [...this.peers.values()]
      .map((peer) => ({ fp: peer.fp, name: peer.name, version: peer.version }))
      .toSorted((first, second) => first.name.localeCompare(second.name))
  }

  public endpointOf(fingerprint: string): Endpoint | null {
    const peer = this.peers.get(fingerprint)
    return peer ? { address: peer.address, port: peer.port } : null
  }

  public clear(): void {
    this.peers.clear()
  }

  private keep(known: Entry | undefined, next: Entry): 'changed' | 'unchanged' {
    if (!known && !this.hasRoomAt(next.address)) return 'unchanged'
    this.peers.set(next.fp, next)
    return isSameEntry(known, next) ? 'unchanged' : 'changed'
  }

  private hasRoomAt(address: string): boolean {
    if (this.peers.size >= MAX_PEERS) return false
    const here = [...this.peers.values()].filter((peer) => peer.address === address)
    return here.length < MAX_PER_ADDRESS
  }
}
