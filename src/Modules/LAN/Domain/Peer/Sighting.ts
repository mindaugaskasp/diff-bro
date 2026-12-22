import type { PeerRow } from './PeerRow'

// One announcement heard: who, where, and for how long it holds.
export interface Sighting extends PeerRow {
  readonly port: number
  readonly address: string
  readonly ttl: number
}
