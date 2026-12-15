// Someone on the local network who is not trusted yet.
export interface NearbyPeer {
  readonly fp: string
  readonly name: string
  readonly version?: number | undefined
}

// Sharing on the local network, as the share dialog sees it. The LAN module's
// store answers to this.
export interface Nearby {
  readonly isEnabled: boolean
  readonly isOnline: boolean
  // A pairing is under way: its dialogs own the keyboard.
  readonly pairing: unknown
  readonly lastAdded: { readonly fp: string; readonly isMine: boolean } | null
  // The fingerprints of trusted keys that can be reached now.
  reachable(): ReadonlySet<string>
  nearby(): readonly NearbyPeer[]
  add(peer: NearbyPeer): Promise<void>
}
