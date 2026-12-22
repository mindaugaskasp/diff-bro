import type { PeerRow } from './PeerRow'
export interface Trusted {
  readonly fingerprint: string
  readonly label: string
}

export interface ShownPeer extends PeerRow {
  readonly isTrusted: boolean
}

// A peer the user already trusts goes by the name they gave it.
export function shownPeers(peers: readonly PeerRow[], trusted: readonly Trusted[]): ShownPeer[] {
  return peers.map((peer) => {
    const own = trusted.find((known) => known.fingerprint === peer.fp)
    return { ...peer, name: own?.label ?? peer.name, isTrusted: own !== undefined }
  })
}
