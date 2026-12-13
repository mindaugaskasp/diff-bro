import type { LanSettings } from '../Domain/Setting/LanSettings'
import type { ShownPeer } from '../Domain/Peer/shownPeers'

// What a window is told: the settings and the computers seen, by name and
// fingerprint. Never an address or a port.
export interface LanState extends LanSettings {
  readonly isOnline: boolean
  readonly peers: ShownPeer[]
}
