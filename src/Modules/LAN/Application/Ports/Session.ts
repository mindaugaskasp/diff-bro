import type { LanSettings } from '../../Domain/Setting/LanSettings'
import type { Endpoint, PeerRow } from '../../Domain/Peer/Peer'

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
