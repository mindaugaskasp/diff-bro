import type { LanSettings } from '../../Domain/Setting/LanSettings'
import type { Endpoint } from '../../Domain/Peer/Endpoint'
import type { PeerRow } from '../../Domain/Peer/PeerRow'

// The sharing session, as the services above it use it.
export interface Session {
  start(): Promise<unknown>
  stop(): Promise<unknown>
  apply(next: LanSettings): Promise<unknown>
  endpointOf(fingerprint: string): Endpoint | null
  peers(): PeerRow[]
  isOnline(): boolean
  settings(): LanSettings
}
